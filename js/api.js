/* Cliente de la API del backend. Guarda el token del administrador en sessionStorage. */
const Api = {
  token: sessionStorage.getItem('tl_token') || '',

  setToken(t) {
    this.token = t;
    t ? sessionStorage.setItem('tl_token', t) : sessionStorage.removeItem('tl_token');
  },

  /** Llama a /api/<ruta>. Lanza Error con el mensaje del servidor si la respuesta no es correcta. */
  async req(ruta, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.token) headers['X-Admin-Token'] = this.token;
    let r;
    try {
      r = await fetch('/api' + ruta, { ...opts, headers });
    } catch (e) {
      throw new Error('No se pudo conectar con el servidor. Inténtalo otra vez.');
    }
    const srv = r.headers.get('X-Servidor-EC2');
    if (srv) setServer(srv);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Error del servidor (' + r.status + ')'), { status: r.status });
    return data;
  }
};
