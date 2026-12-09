export const APP_NAME = import.meta.env.VITE_APP_NAME || 'MiMapa';
export const TYPES = {
  pending: { label: 'Punto temporal', icon: 'flag' },
  zone: { label: 'Zona / urbanización', icon: 'map' }, sector: { label: 'Sector', icon: 'layers' },
  block: { label: 'Manzana', icon: 'grid-2x2' }, lot: { label: 'Lote', icon: 'land-plot' },
  house: { label: 'Vivienda', icon: 'house' }, entrance: { label: 'Entrada', icon: 'door-open' },
  street: { label: 'Calle / cuadra', icon: 'route' }, business: { label: 'Negocio', icon: 'store' },
  park: { label: 'Parque', icon: 'trees' }, reference: { label: 'Referencia', icon: 'flag' }, custom: { label: 'Punto personal', icon: 'map-pin' }
};
// Centro urbano de Talara. Solo es la vista inicial; se puede registrar en cualquier lugar.
export const DEFAULT_CENTER = [-4.57722, -81.27194];
export const VIEW_STORAGE_KEY = 'map-view:talara-v1';
export const COLORS = ['#11695e','#e49b38','#4169a1','#a065a6','#d05e56','#687f3a'];

export const DEFAULT_LOCATION = { district: 'Pariñas', province: 'Talara', department: 'Piura' };
