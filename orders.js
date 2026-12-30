document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="https://shop.ingramspark.com/"]');
  if(!link || location.hostname!=='www.thebloodlinewatchers.com')return;
  function send(){ window.dataLayer.push(arguments); }
  send('event','retailer_click',{cta_id:link.dataset.track || 'book_2_direct',link_domain:link.hostname,send_to:'G-ZDLC7LS097'});
});
