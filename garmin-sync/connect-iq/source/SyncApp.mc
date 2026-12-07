import Toybox.Application;
import Toybox.Communications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

class SyncApp extends Application.AppBase {
    function initialize() { AppBase.initialize(); }
    function getInitialView() {
        var view = new SyncView();
        return [view, new SyncInput(view)];
    }
}

class SyncView extends WatchUi.View {
    var selected = 0;
    var busy = false;
    var status = "Selecciona un dia";
    var days = ["Lunes","Martes","Miercoles","Jueves","Viernes","Toda la semana"];
    var queue = [];
    var index = 0;
    var base = "";
    function initialize() { View.initialize(); }
    function onUpdate(dc) {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK); dc.clear();
        var w=dc.getWidth(); var h=dc.getHeight();
        dc.setColor(0xD6F49C,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,h*0.20,Graphics.FONT_SMALL,"KETTLEBELL CLUB",Graphics.TEXT_JUSTIFY_CENTER);
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,h*0.38,Graphics.FONT_MEDIUM,days[selected],Graphics.TEXT_JUSTIFY_CENTER);
        dc.drawText(w/2,h*0.55,Graphics.FONT_XTINY,status,Graphics.TEXT_JUSTIFY_CENTER);
        dc.drawText(w/2,h*0.72,Graphics.FONT_XTINY,"START: descargar",Graphics.TEXT_JUSTIFY_CENTER);
    }
    function move(delta) {
        if(!busy) { selected=(selected+delta+days.size())%days.size(); WatchUi.requestUpdate(); }
    }
    function start() {
        if(busy) { return; }
        var configured=Application.Properties.getValue("SyncUrl");
        if(!(configured instanceof Lang.String) || configured.length()==0 || !configured.substring(0,8).equals("https://")) {
            status="Configura URL HTTPS"; WatchUi.requestUpdate(); return;
        }
        base=configured;
        if(base.substring(base.length()-1,base.length()).equals("/")) { base=base.substring(0,base.length()-1); }
        queue=selected==5?[1,2,3,4,5]:[selected+1];
        busy=true; index=0; nextFile();
    }
    function nextFile() {
        if(index>=queue.size()) { busy=false; status="Descarga completada"; WatchUi.requestUpdate(); return; }
        status="Descargando "+(index+1).toString()+"/"+queue.size().toString(); WatchUi.requestUpdate();
        Communications.makeWebRequest(base+"/day"+queue[index].toString()+".fit",{},{
            :method=>Communications.HTTP_REQUEST_METHOD_GET,
            :responseType=>Communications.HTTP_RESPONSE_CONTENT_TYPE_FIT
        },method(:onReceive));
    }
    function onReceive(code,data) {
        if(code!=200 || data==null) { busy=false; status="Error "+code.toString(); WatchUi.requestUpdate(); return; }
        // Native FIT import returns an iterator. Empty means no supported content.
        if(!(data has :next) || data.next()==null) { busy=false; status="FIT no importado"; WatchUi.requestUpdate(); return; }
        index++; nextFile();
    }
}

class SyncInput extends WatchUi.BehaviorDelegate {
    var view;
    function initialize(v) { BehaviorDelegate.initialize(); view=v; }
    function onNextPage() { view.move(1); return true; }
    function onPreviousPage() { view.move(-1); return true; }
    function onSelect() { view.start(); return true; }
}
