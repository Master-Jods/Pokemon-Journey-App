// Installable shell. Authentication and game state are retrieved live.
self.addEventListener('fetch',event=>{
  if(event.request.mode==='navigate') event.respondWith(fetch(event.request).catch(()=>new Response(
    'The Trainer App needs a connection to the event server. Reconnect and try again.',
    {headers:{'Content-Type':'text/plain; charset=utf-8'}}
  )))
})
