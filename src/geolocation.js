export class Geolocation {
  watchId = null;
  constructor(onPosition, onError, onState) {
    this.onPosition = onPosition; this.onError = onError; this.onState = onState;
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
  }
  locate() {
    if (!navigator.geolocation) return this.onError('El GPS no está disponible en este navegador.');
    navigator.geolocation.getCurrentPosition(p => this.onPosition(p, true), e => this.onError(this.message(e)), { enableHighAccuracy: true, timeout: 15000, maximumAge: 15000 });
  }
  toggle() {
    if (this.watchId !== null) return this.stop();
    if (!navigator.geolocation) return this.onError('El GPS no está disponible.');
    this.watchId = navigator.geolocation.watchPosition(p => this.onPosition(p,true), e => { this.onError(this.message(e)); this.stop(); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }); this.onState(true);
  }
  stop() { if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId); this.watchId = null; this.onState(false); }
  message(e) { return e.code === 1 ? 'Permite el acceso a la ubicación en los ajustes del navegador.' : 'No se pudo obtener la ubicación. Comprueba la señal GPS.'; }
}
