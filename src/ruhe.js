// Nimmt der Kameralage in AR das Zittern. Hält man das Gerät ruhig, wird stark geglättet; bewegt man es, folgt die Kamera sofort (1€-Filter).
// leine: So weit darf die geglättete Lage höchstens von der gemessenen abweichen, sonst schwimmt das Tier auf dem Kamerabild
import { Quaternion, Vector3 } from 'three';
const anteil = (hz, dt) => 1 - Math.exp(-2 * Math.PI * hz * dt);
export class Ruhe {
  constructor({ dreh, ort, leineDreh = Infinity, leineOrt = Infinity }) {
    Object.assign(this, { dreh, ort, leineDreh, leineOrt });
    this.q = new Quaternion();
    this.p = new Vector3();
    this.q1 = new Quaternion();
    this.p1 = new Vector3();
    this.wq = new Vector3();
    this.wp = new Vector3();
    this.d = new Quaternion();
    this.v = new Vector3();
    this.neu();
  }
  neu() {
    this.leer = true;
  }
  // q und p (darf fehlen) sind die Messung; das Ergebnis steht in this.q und this.p
  nimm(q, p, dt) {
    if (this.leer || dt > 0.4 || this.q.angleTo(q) > 0.5 || (p && this.p.distanceTo(p) > 0.5)) {
      this.leer = false;
      this.q.copy(q);
      this.q1.copy(q);
      if (p) this.p1.copy(this.p.copy(p));
      this.wq.set(0, 0, 0);
      this.wp.set(0, 0, 0);
      return this;
    }
    if (!(dt > 0)) return this;
    const lang = anteil(1.2, dt),
      { d, v } = this;
    // Geglättetes Tempo: Rauschen hebt sich darin auf, eine echte Bewegung nicht
    d.copy(this.q1).invert().premultiply(q);
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    this.wq.lerp(v.set(d.x, d.y, d.z).multiplyScalar(2 / dt), lang);
    this.q1.copy(q);
    this.q.slerp(q, anteil(this.dreh[0] + this.dreh[1] * this.wq.length(), dt));
    const w = this.q.angleTo(q);
    if (w > this.leineDreh) this.q.slerp(q, 1 - this.leineDreh / w);
    if (p) {
      this.wp.lerp(v.copy(p).sub(this.p1).divideScalar(dt), lang);
      this.p1.copy(p);
      this.p.lerp(p, anteil(this.ort[0] + this.ort[1] * this.wp.length(), dt));
      const a = this.p.distanceTo(p);
      if (a > this.leineOrt) this.p.lerp(p, 1 - this.leineOrt / a);
    }
    return this;
  }
}
