import Toybox.Application;
import Toybox.Communications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.PersistedContent;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

class SyncApp extends Application.AppBase {
    function initialize() { AppBase.initialize(); }
    function getInitialView() {
        var view = new SyncView();
        return [view, new SyncInput(view)];
    }
}

class SyncView extends WatchUi.View {
    const BASE = "https://kettlebell-sync.fernandocoronillaventas.workers.dev";
    var selected as Lang.Number = 0;
    var busy = false;
    var loaded = false;
    var status = "Conectando...";
    var week = "";
    var firstDate = "";
    var lastDate = "";
    var today = "";
    var days = ["Lunes","Martes","Miercoles","Jueves","Viernes",
                "Sabado: casa","Domingo: casa","Sabado: trote","Domingo: trote",
                "Toda la semana"];
    var files as Lang.Array = [];
    var installed as Lang.Array = [];
    var queue as Lang.Array = [];
    var idx as Lang.Number = 0;
    var count as Lang.Number = 0;

    function initialize() { View.initialize(); }
    function onShow() { if(!busy) { fetchWeek(false); } }

    function currentDate() {
        var d = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return d.year.format("%04d")+"-"+d.month.format("%02d")+"-"+d.day.format("%02d");
    }

    function onUpdate(dc) {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK); dc.clear();
        var w=dc.getWidth(); var h=dc.getHeight();
        dc.setColor(0xD6F49C,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,h*0.10,Graphics.FONT_XTINY,"KETTLEBELL CLUB 1.1",Graphics.TEXT_JUSTIFY_CENTER);
        dc.setColor(Graphics.COLOR_LT_GRAY,Graphics.COLOR_TRANSPARENT);
        var range = loaded ? firstDate.substring(5,10)+" / "+lastDate.substring(5,10) : "Semana";
        dc.drawText(w/2,h*0.20,Graphics.FONT_XTINY,range,Graphics.TEXT_JUSTIFY_CENTER);
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,h*0.32,Graphics.FONT_SMALL,days[selected],Graphics.TEXT_JUSTIFY_CENTER);
        if(loaded && selected<9) {
            var item = files[selected] as Lang.Dictionary;
            var dt = item["date"] as Lang.String;
            var sec = item["seconds"] as Lang.Number;
            dc.drawText(w/2,h*0.43,Graphics.FONT_XTINY,dt.substring(5,10)+" | "+(sec/60).toString()+" min",Graphics.TEXT_JUSTIFY_CENTER);
            dc.setColor(installed[selected] ? 0xD6F49C : Graphics.COLOR_LT_GRAY,Graphics.COLOR_TRANSPARENT);
            var label = installed[selected] ? "Instalado" : "Disponible";
            if(dt.equals(today)) { label = "HOY | "+label; }
            if(selected>=5) { label = "Opcional | "+label; }
            dc.drawText(w/2,h*0.52,Graphics.FONT_XTINY,label,Graphics.TEXT_JUSTIFY_CENTER);
        } else if(loaded) {
            dc.drawText(w/2,h*0.46,Graphics.FONT_SMALL,count.toString()+"/5 instalados",Graphics.TEXT_JUSTIFY_CENTER);
        }
        dc.setColor(0xD6F49C,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,h*0.66,Graphics.FONT_XTINY,status,Graphics.TEXT_JUSTIFY_CENTER);
        dc.setColor(Graphics.COLOR_LT_GRAY,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,h*0.79,Graphics.FONT_XTINY,busy ? "Sincronizando..." : "START: "+(loaded ? "descargar" : "reintentar"),Graphics.TEXT_JUSTIFY_CENTER);
    }
    function move(delta) {
        if(!busy) { selected=(selected+delta+days.size())%days.size(); WatchUi.requestUpdate(); }
    }
    function fail(s) { busy=false; status=s; WatchUi.requestUpdate(); }

    function fetchWeek(download) {
        if(busy) { return; }
        busy=true; status="Buscando semana"; WatchUi.requestUpdate();
        Communications.makeWebRequest(BASE+"/v2/week.json",{},{
            :method=>Communications.HTTP_REQUEST_METHOD_GET,
            :responseType=>Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON,
            :context=>download
        },method(:onWeek));
    }
    function onWeek(code as Lang.Number,data as Communications.ContentType or Null,context as Lang.Object) as Void {
        if(code!=200 || !(data instanceof Lang.Dictionary)) { loaded=false; fail("Error semana "+code.toString()); return; }
        var nextWeek=data["week"]; var start=data["start"]; var end=data["end"]; var items=data["files"];
        if(!(nextWeek instanceof Lang.String) || !(start instanceof Lang.String) || !(end instanceof Lang.String) || !(items instanceof Lang.Array) || items.size()!=9 || start.length()!=10 || end.length()!=10) {
            loaded=false; fail("Catalogo incorrecto"); return;
        }
        for(var i=0;i<9;i++) {
            var item=items[i];
            if(!(item instanceof Lang.Dictionary) || !(item["name"] instanceof Lang.String) || !(item["date"] instanceof Lang.String) || item["date"].length()!=10 || !(item["seconds"] instanceof Lang.Number) || item["slot"]!=i+1) {
                loaded=false; fail("Sesion incorrecta"); return;
            }
        }
        var download = context as Lang.Boolean;
        var changed=!loaded || !week.equals(nextWeek);
        week=nextWeek; firstDate=start; lastDate=end; files=items; today=currentDate(); loaded=true;
        if(changed) {
            selected=0;
            for(var j=0;j<7;j++) {
                var dayItem=files[j] as Lang.Dictionary;
                if(dayItem["date"].equals(today)) { selected=j; break; }
            }
        }
        if(!scanInstalled()) { fail("Error lista Garmin"); return; }
        if(context == true) {
            if(changed) { fail("Semana nueva: START"); return; }
            beginQueue();
        } else { fail("Listo"); }
    }

    // Inspect actual workouts owned by this app. No deletion of native content.
    function scanInstalled() {
        installed=[false,false,false,false,false,false,false,false,false]; count=0;
        try {
            var iterator=PersistedContent.getAppWorkouts();
            var item=iterator.next();
            while(item!=null) {
                if(item instanceof PersistedContent.Workout) {
                    var name=item.getName(); var id=item.getId();
                    for(var i=0;i<9;i++) {
                        var f=files[i] as Lang.Dictionary;
                        var remembered=Application.Storage.getValue("kb:"+week+":"+(i+1).toString());
                        if(name.equals(f["name"]) || (remembered instanceof Lang.Number && remembered==id)) { installed[i]=true; }
                    }
                }
                item=iterator.next();
            }
            for(var j=0;j<5;j++) { if(installed[j]) { count++; } }
            return true;
        } catch(e) { return false; }
    }

    function start() { if(!busy) { fetchWeek(loaded); } }
    function beginQueue() {
        queue=[]; idx=0;
        if(selected==9) {
            for(var i=0;i<5;i++) { if(!installed[i]) { queue.add(i+1); } }
        } else if(!installed[selected]) { queue.add(selected+1); }
        if(queue.size()==0) { fail("Ya instalado"); return; }
        nextFile();
    }
    function nextFile() {
        if(idx>=queue.size()) {
            if(!scanInstalled()) { fail("Importado; revisa HIIT"); return; }
            fail("Descarga completada"); return;
        }
        status="Descargando "+(idx+1).toString()+"/"+queue.size().toString(); WatchUi.requestUpdate();
        Communications.makeWebRequest(BASE+"/day"+queue[idx].toString()+".fit",{"week"=>week},{
            :method=>Communications.HTTP_REQUEST_METHOD_GET,
            :responseType=>Communications.HTTP_RESPONSE_CONTENT_TYPE_FIT
        },method(:onReceive));
    }
    function onReceive(code as Lang.Number,data as Communications.ContentType or Null) as Void {
        if(code!=200 || !(data instanceof PersistedContent.Iterator)) { fail("Error FIT "+code.toString()); return; }
        var item=data.next();
        if(!(item instanceof PersistedContent.Workout)) { fail("FIT no importado"); return; }
        var slot=queue[idx] as Lang.Number;
        Application.Storage.setValue("kb:"+week+":"+slot.toString(),item.getId());
        idx++; nextFile();
    }
}

class SyncInput extends WatchUi.BehaviorDelegate {
    var view;
    function initialize(v) { BehaviorDelegate.initialize(); view=v; }
    function onNextPage() { view.move(1); return true; }
    function onPreviousPage() { view.move(-1); return true; }
    function onSelect() { view.start(); return true; }
}
