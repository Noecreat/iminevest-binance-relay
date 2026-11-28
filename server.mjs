import http from 'node:http';
const PORT = Number(process.env.PORT || 10000);
const ALLOWED = new Set(['/api/v3/time','/api/v3/exchangeInfo','/api/v3/ticker/24hr','/api/v3/ticker/price','/api/v3/klines','/api/v3/depth','/api/v3/trades','/api/v3/aggTrades']);
const upstreams = ['https://api.binance.com','https://data-api.binance.vision'];
const cors = {'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'Content-Type','cache-control':'no-store'};
const json=(res,status,body)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8',...cors});res.end(JSON.stringify(body));};
const server=http.createServer(async(req,res)=>{
 if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end();}
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/health')return json(res,200,{ok:true,service:'iminevest-binance-relay'});
 if(req.method!=='GET'||!ALLOWED.has(u.pathname))return json(res,404,{ok:false,code:'NOT_FOUND'});
 let last='upstream unavailable';
 for(const base of upstreams){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);try{const r=await fetch(base+u.pathname+u.search,{headers:{accept:'application/json'},signal:controller.signal});if(!r.ok){last='HTTP '+r.status;continue;}res.writeHead(200,{'content-type':r.headers.get('content-type')||'application/json; charset=utf-8',...cors});return res.end(await r.text());}catch(e){last=e?.message||last;}finally{clearTimeout(timer);}}
 return json(res,503,{ok:false,code:'BINANCE_UPSTREAM_UNAVAILABLE',message:last});
});
server.listen(PORT,'0.0.0.0',()=>console.log('relay listening on '+PORT));
