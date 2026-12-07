import Toybox.Application;
import Toybox.Communications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.PersistedContent;
import Toybox.System;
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
    var scanned = false;
    var status = "Conectando...";
    var week = "";
    var firstDate = "";
    var lastDate = "";
    var today = "";
    var days = ["Lunes","Martes","Miercoles","Jueves","Viernes",
                "Sabado: casa","Domingo: casa","Sabado: trote","Domingo: trote",
                "Toda la semana"];
    var files as Lang.Array = [];
    var installed as Lang.Array = [false,false,false,false,false,false,false,false,false];
    var queue as Lang.Array = [];
    var idx as Lang.Number = 0;
    var count as Lang.Number = 0;

    function initialize() { View.initialize(); }
    function onShow() { if(!busy) { fetchWeek(false); } }

    function currentDate() {
        var d = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return d.year.format("%04d")+"-"+d.month.format("%02d")+"-"+d.day.format("%02d");
    }

    // MIP-friendly palette and responsive layout for the two Fenix 8 Solar sizes.
    function accent() {
        if(selected==1) { return 0xFFFF00; }
        if(selected==2) { return 0x00FFFF; }
        if(selected==4) { return 0xFF9900; }
        if(selected==7 || selected==8) { return 0x00CCFF; }
        if(selected>=5 && selected<7) { return 0xCCCCFF; }
        return 0xD6F49C;
    }
    function sessionTitle() {
        var titles=["Full Body","Pierna","Tren superior","Full Body Flow","HIIT / HYROX",
                    "En casa","En casa","Trote","Trote","Semana completa"];
        return titles[selected];
    }
    function center(dc, y, font, value, color, maxWidth) {
        if(dc.getTextWidthInPixels(value,font)>maxWidth) { font=Graphics.FONT_XTINY; }
        dc.setColor(color,Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth()/2,y-dc.getFontHeight(font)/2,font,value,Graphics.TEXT_JUSTIFY_CENTER);
    }
    function pill(dc, y, value, color) {
        var w=dc.getWidth(); var h=dc.getHeight();
        var font=Graphics.FONT_XTINY;
        var pw=dc.getTextWidthInPixels(value,font)+w*0.08;
        var ph=dc.getFontHeight(font)+h*0.026;
        dc.setColor(0x333333,Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle((w-pw)/2,y-ph/2,pw,ph,ph/2);
        center(dc,y,font,value,color,w*0.76);
    }
    function progress(dc,y) {
        var w=dc.getWidth(); var h=dc.getHeight();
        var bw=w*0.078; var gap=w*0.020; var x=(w-(bw*5+gap*4))/2;
        for(var i=0;i<5;i++) {
            dc.setColor((scanned && installed[i]) ? 0xD6F49C : 0x555555,Graphics.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(x+i*(bw+gap),y,bw,h*0.017,2);
            if(selected==i) {
                dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
                dc.fillCircle(x+i*(bw+gap)+bw/2,y+h*0.033,2);
            }
        }
    }
    function onUpdate(dc) {
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK); dc.clear();
        var w=dc.getWidth(); var h=dc.getHeight();
        var color=accent(); var radius=(w<h?w:h)/2-5;
        dc.setColor(0x333333,Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(2); dc.drawCircle(w/2,h/2,radius);
        dc.setColor(color,Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(3); dc.drawArc(w/2,h/2,radius,Graphics.ARC_COUNTER_CLOCKWISE,40,140);
        dc.setPenWidth(1);
        center(dc,h*0.12,Graphics.FONT_XTINY,"KETTLEBELL 1.2",color,w*0.60);
        if(!loaded) {
            center(dc,h*0.35,Graphics.FONT_SMALL,"Tu entrenamiento",Graphics.COLOR_WHITE,w*0.82);
            center(dc,h*0.50,Graphics.FONT_XTINY,status,Graphics.COLOR_LT_GRAY,w*0.83);
            center(dc,h*0.69,Graphics.FONT_XTINY,busy?"Cargando...":"START: reintentar",color,w*0.76);
            return;
        }
        if(selected<9) {
            var item=files[selected] as Lang.Dictionary;
            var dt=item["date"] as Lang.String;
            var sec=item["seconds"] as Lang.Number;
            var day=days[selected];
            if(selected==5 || selected==7) { day="Sabado"; }
            if(selected==6 || selected==8) { day="Domingo"; }
            center(dc,h*0.23,Graphics.FONT_XTINY,day+" | "+dt.substring(8,10)+"/"+dt.substring(5,7),Graphics.COLOR_LT_GRAY,w*0.75);
            var tag=selected>=5 ? "OPCIONAL" : "PLAN SEMANAL";
            if(dt.equals(today)) { tag=selected>=5?"HOY / OPCIONAL":"HOY"; }
            center(dc,h*0.32,Graphics.FONT_XTINY,tag,color,w*0.82);
            center(dc,h*0.43,Graphics.FONT_MEDIUM,sessionTitle(),Graphics.COLOR_WHITE,w*0.86);
            center(dc,h*0.55,Graphics.FONT_LARGE,(sec/60).toString()+" min",Graphics.COLOR_WHITE,w*0.84);
            var label=!scanned?"SIN VERIFICAR":(installed[selected]?"INSTALADO":"DISPONIBLE");
            pill(dc,h*0.67,label,(scanned && installed[selected])?0xD6F49C:Graphics.COLOR_LT_GRAY);
        } else {
            var range=firstDate.substring(8,10)+"/"+firstDate.substring(5,7)+" - "+lastDate.substring(8,10)+"/"+lastDate.substring(5,7);
            center(dc,h*0.23,Graphics.FONT_XTINY,range,Graphics.COLOR_LT_GRAY,w*0.76);
            center(dc,h*0.36,Graphics.FONT_MEDIUM,"Semana completa",Graphics.COLOR_WHITE,w*0.88);
            center(dc,h*0.50,Graphics.FONT_LARGE,scanned?count.toString()+"/5":"--/5",color,w*0.84);
            center(dc,h*0.59,Graphics.FONT_XTINY,"Instalados L-V",Graphics.COLOR_LT_GRAY,w*0.84);
            progress(dc,h*0.67);
        }
        var footer=busy?status:"";
        if(!busy && !status.equals("Listo")) { footer=status; }
        if(footer.length()==0) {
            footer=(scanned?count.toString()+"/5 instalados":"Sin verificar")+" | "+(selected+1).toString()+"/10";
        }
        center(dc,h*0.77,Graphics.FONT_XTINY,footer,Graphics.COLOR_LT_GRAY,w*0.76);
        var action="START: descargar";
        if(!scanned) { action="START: reintentar"; }
        else if(selected==9 && count==5) { action="START: actualizar"; }
        else if(selected<9 && installed[selected]) { action="START: entrenar"; }
        center(dc,h*0.86,Graphics.FONT_XTINY,busy?"Sincronizando...":action,color,w*0.65);
    }
    function move(delta) {
        if(!busy) { selected=(selected+delta+days.size())%days.size(); if(loaded && scanned) { status="Listo"; } WatchUi.requestUpdate(); }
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
        var dateChanged=!today.equals(currentDate());
        week=nextWeek; firstDate=start; lastDate=end; files=items; today=currentDate(); loaded=true;
        if(changed || dateChanged) {
            selected=0;
            for(var j=0;j<7;j++) {
                var dayItem=files[j] as Lang.Dictionary;
                if(dayItem["date"].equals(today)) { selected=j; break; }
            }
        }
        if(!scanInstalled()) { fail("Error lista Garmin"); return; }
        if(download) {
            if(changed || dateChanged) { fail("Fecha nueva: START"); return; }
            if(selected<9 && installed[selected]) { busy=false; launchWorkout(); }
            else { beginQueue(); }
        } else { fail("Listo"); }
    }

    // Inspect actual workouts owned by this app. No deletion of native content.
    function scanInstalled() {
        scanned=false;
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
            scanned=true;
            return true;
        } catch(e) { return false; }
    }

    // Resolve the same app-owned workout by name or stored ID before handing off.
    function launchWorkout() {
        if(!loaded || !scanned || selected>=9) { return; }
        try {
            var f=files[selected] as Lang.Dictionary;
            var remembered=Application.Storage.getValue("kb:"+week+":"+(selected+1).toString());
            var iterator=PersistedContent.getAppWorkouts();
            var item=iterator.next();
            while(item!=null) {
                if(item instanceof PersistedContent.Workout) {
                    if(item.getName().equals(f["name"]) || (remembered instanceof Lang.Number && remembered==item.getId())) {
                        status="Abriendo Garmin"; WatchUi.requestUpdate();
                        System.exitTo(item.toIntent());
                        return;
                    }
                }
                item=iterator.next();
            }
            scanInstalled(); fail("No instalado: START");
        } catch(e) { fail("Abre HIIT o Carrera"); }
    }
    function start() {
        if(busy) { return; }
        if(loaded && scanned && selected<9 && installed[selected] && today.equals(currentDate())) {
            launchWorkout();
        } else { fetchWeek(loaded && scanned); }
    }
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
