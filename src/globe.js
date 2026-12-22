// A low-poly Earth for the map: faceted land and sea from a coarse Natural Earth land mask (public domain), with city pins.
import * as THREE from '../vendor/three.module.min.js';

const LAND = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA_5___gAAAAAAAAAAAAAAAAEz_P__8ABwAAAADAAAAAAAABKZAP__8AAAAA4AH4AAAAAAADwDQAP_8AAAAGAH_4AIAAgEAAfG_gH_4AAAAGHf__9_gAB___1Ds4H_gAAf4F6_______8_____w-H8BAB_0_________AP____UcHwCAD3_________-A____8BgDgAAPn________74AeB__-B-AAAAPn_______4CAAIAf__h-AAACFP_______gOAAAAP__7_gAANH________wMAAAAH____wAAD_________wAAAAAD___04AAD_________wAAAAAD___8AAAB__X3_____gAAAAAD___wAAAB6-Dv_____EAAAAAD___gAAAPhvbz____8IAAAAAB___AAAAPAp_z___-IIAAAAAB___AAAAA8Af_____EwAAAAAAf_-AAAAH8AP_____BAAAAAAAX_4AAAAP_uv_____gAAAAAAAP8EAAAAP___v____gAAAAAAAD4EAAAA___3z____AAAAAAAAB4AAAAA___3-H__-gAAAAAAAA4gAAAB___7_D-fgAAAAAAAAA9gYAAA___7-B8PQAAAAAAAAAHgAAAB___94B4HggAAAAAAAAA4AAAB____gAwHwwAAAAAAAAAAoAAA___-QAwFgAAAAAAAAAAF_AAAf___wAAEAIAAAAAAAAAB_gAAPv__wAICAAAAAAAAAAAB_8AAAD__gAAGGAAAAAAAAAAD_8AAAD__AAADOAAAAAAAAAAD__AAAD_-AAADOjAAAAAAAAAD__4AAD_8AAABAg8AAAAAAAAD__8AAB_8AAAAgAeAAAAAAAAD__8AAB_8AAAABoIAAAAAAAAB__4AAB_8AAAAAAAAAAAAAAAB__wAAB_8QAAAADAAAAAAAAAAf_wAAB_8wAAAAfkAAAAAAAAAP_wAAB_wwAAAAf-AAAAAAAAAP_wAAB_xgAAAD__AAAAAAAAAP_AAAA_xgAAAH__AAAAAAAAAP-AAAA_gAAAAH__gAAAAAAAAf8AAAAfgAAAAD__gAAAAAAAAf8AAAAfAAAAAD__gAAAAAAAAf4AAAAcAAAAADw_gAAAAAAAAfgAAAAAAAAAAAAPAAAAAAAAAfAAAAAAAAAAAAACACAAAAAAA8AAAAAAAAAAAAACAEAAAAAAAcAAAAAAAAAAAAAAAIAAAAAAA4AAAAAAAAAAAAAAAQAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAwgAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAACAAAAAAAGAABEAAAAAAAAAAAEAAAAAAR_8f____gAAAAAAAA-AAAF____5______wAAABAf-_AAB____________gAAP____wAAP___________-AAT____-ADj_____________gAD_____4AH____________8AAB_____________________w________________________________________________', LW = 144, LH = 72, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
let bits = null;
function isLand(lat, lon) {
  if (!bits) { bits = new Uint8Array(LW * LH); for (let k = 0; k < LAND.length; k++) { const v = A.indexOf(LAND[k]); for (let b = 0; b < 6; b++) { const i = k * 6 + b; if (i < bits.length) bits[i] = (v >> (5 - b)) & 1; } } }
  const i = Math.floor(((lon + 180) / 360) * LW) % LW, j = Math.min(LH - 1, Math.max(0, Math.floor(((90 - lat) / 180) * LH)));
  return bits[j * LW + ((i + LW) % LW)] === 1;
}
// where each city sits on the globe
export const CITY_LL = { 'Los Angeles': [34, -118.2], 'San Francisco': [37.8, -122.4], 'New York': [40.7, -74], 'Mexico City': [19.4, -99.1], Tokyo: [35.7, 139.7], Cairo: [30, 31.2],
  Toronto: [43.7, -79.4], Rio: [-22.9, -43.2], Beijing: [39.9, 116.4], London: [51.5, -0.1], Moscow: [55.8, 37.6], Agra: [27.2, 78], Rome: [41.9, 12.5], Honolulu: [21.3, -157.8],
  'Las Vegas': [36.2, -115.1], Vancouver: [49.3, -123.1], Santiago: [-33.4, -70.6], Dublin: [53.3, -6.3], Edinburgh: [55.9, -3.2], Amsterdam: [52.4, 4.9], Paris: [48.9, 2.35], Berlin: [52.5, 13.4],
  Jerusalem: [31.8, 35.2], Dubai: [25.2, 55.3], Seoul: [37.6, 127], Sydney: [-33.9, 151.2], Miami: [25.8, -80.2], Nairobi: [-1.3, 36.8], Manaus: [-3.1, -60], Athens: [38, 23.7], Barcelona: [41.4, 2.2], Istanbul: [41, 29] };
export function llToVec(lat, lon, r, out = new THREE.Vector3()) {
  const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  return out.set(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)).multiplyScalar(r);
}
export function makeGlobe(R) {
  const geo = new THREE.IcosahedronGeometry(R, 12).toNonIndexed(), pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3), v = new THREE.Vector3(), c = new THREE.Color();
  for (let f = 0; f < n; f += 3) {
    v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, f + k)); v.normalize();
    const lat = (Math.asin(v.y) * 180) / Math.PI, lon = (Math.atan2(v.x, v.z) * 180) / Math.PI, land = isLand(lat, lon), al = Math.abs(lat);
    if (al > 70) c.set(0xf4fbff); else if (land) c.set(al < 23 ? 0x5fc24a : al < 45 ? 0x7fcf5a : 0x4fae52).offsetHSL(0, 0, (Math.sin(f * 12.9) * 0.5) * 0.06); else c.set(0x2f8fe8).offsetHSL(0, 0, (Math.sin(f * 7.1) * 0.5) * 0.04);
    if (land && al > 10 && al < 35 && (lon > -15 && lon < 60 || lon > 115 && lon < 150 && lat < 0)) c.set(0xe8c878); // deserts
    for (let k = 0; k < 3; k++) { col.set([c.r, c.g, c.b], (f + k) * 3); if (land || al > 70) { v.fromBufferAttribute(pos, f + k).multiplyScalar(1.018); pos.setXYZ(f + k, v.x, v.y, v.z); } }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const atmo = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 1.08, 3), new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.12, side: THREE.BackSide, depthWrite: false }));
  const g = new THREE.Group(); g.add(m, atmo); return g;
}
