export class Geolocation {
  watchId = null;
  constructor(onPosition, onError, onState, onStatus = () => {}) {
    Object.assign(this,{onPosition,onError,onState,onStatus});
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
  }
  error(e) { this.onStatus({loading:false}); this.onError(this.message(e)); }
  locate() {
    if (!navigator.geolocation) return this.onError('La ubicación no está disponible en este navegador. Abre el mapa en Safari o Chrome.');
    if (!globalThis.isSecureContext) return this.onError('Abre el enlace HTTPS de MiMapa para usar tu ubicación.');
    this.onStatus({loading:true});
    navigator.geolocation.getCurrentPosition(p => {this.onStatus({loading:false,accuracy:p.coords.accuracy});this.onPosition(p,true);}, e => this.error(e), {enableHighAccuracy:true,timeout:15000,maximumAge:0});
  }
  toggle() {
    if (this.watchId !== null) return this.stop();
    if (!navigator.geolocation) return this.onError('La ubicación no está disponible en este navegador.');
    this.onStatus({loading:true});
    this.watchId = navigator.geolocation.watchPosition(p => {this.onStatus({loading:false,accuracy:p.coords.accuracy});this.onPosition(p,true);}, e => {this.error(e);if(e.code===1)this.stop();}, {enableHighAccuracy:true,timeout:20000,maximumAge:5000});this.onState(true);
  }
  stop() { if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);this.watchId=null;this.onState(false);this.onStatus({loading:false}); }
  message(e) { return e.code===1?'Permite la ubicación para este sitio en los ajustes del navegador. Si abriste MiMapa dentro de otra app, abre el enlace en Safari o Chrome.':e.code===3?'La ubicación está tardando. Comprueba que la ubicación del teléfono esté activada y vuelve a pulsar Mi ubicación.':'No se pudo obtener la ubicación. Comprueba que la ubicación del teléfono esté activada y tengas señal.'; }
}
