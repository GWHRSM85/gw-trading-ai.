const corsHeaders = (origin, allowed) => ({
  'Access-Control-Allow-Origin': origin === allowed ? origin : 'null',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept, Content-Type',
  'Vary': 'Origin',
  'Cache-Control': 'no-store'
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || '';
    const headers = corsHeaders(origin, allowed);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'GET') return Response.json({ error: 'Método no permitido.' }, { status: 405, headers });
    if (!allowed || origin !== allowed) return Response.json({ error: 'Origen no autorizado. Configura ALLOWED_ORIGIN con el dominio exacto de tu aplicación.' }, { status: 403, headers });
    if (!env.TWELVE_DATA_API_KEY) return Response.json({ error: 'Falta configurar el secreto TWELVE_DATA_API_KEY en Cloudflare.' }, { status: 503, headers });

    const url = new URL(request.url);
    if (url.pathname !== '/api/candles') return Response.json({ error: 'Ruta no encontrada.' }, { status: 404, headers });
    const symbol = url.searchParams.get('symbol') || 'EUR/USD';
    const interval = url.searchParams.get('interval') || '5min';
    const outputsize = Math.min(Math.max(Number(url.searchParams.get('outputsize') || 100), 30), 500);
    if (symbol !== 'EUR/USD' || interval !== '5min') return Response.json({ error: 'Esta primera versión solo habilita EUR/USD en 5 minutos.' }, { status: 400, headers });

    const apiUrl = new URL('https://api.twelvedata.com/time_series');
    apiUrl.search = new URLSearchParams({ symbol, interval, outputsize: String(outputsize), timezone: 'America/Bogota', format: 'JSON' });
    try {
      const upstream = await fetch(apiUrl, { headers: { 'Authorization': `apikey ${env.TWELVE_DATA_API_KEY}`, 'Accept': 'application/json' } });
      const data = await upstream.json();
      if (!upstream.ok || data.status === 'error' || !Array.isArray(data.values)) {
        return Response.json({ error: data.message || data.code || 'Twelve Data no devolvió velas válidas.' }, { status: 502, headers });
      }
      return Response.json({ provider: 'Twelve Data', symbol, interval, count: data.values.length, values: data.values }, { headers });
    } catch (error) {
      return Response.json({ error: 'No fue posible contactar al proveedor de datos.' }, { status: 502, headers });
    }
  }
};
