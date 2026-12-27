import fs from 'node:fs';
const dir=new URL('../app/ui/assets/',import.meta.url);
const icons='plus x minus square copy arrow-left arrow-right rotate-cw house star download ellipsis shield-check globe lock-keyhole search arrow-up arrow-up-right arrow-down clock-3 history book-marked bookmark settings-2 settings panel-right open menu sparkles bot link-2 text-select list tree-palm trash-2 check circle-check circle-alert chevron-down chevron-up chevron-right chevron-left send square-stop pause play folder-open refresh-cw sun moon monitor pen-line palette terminal activity link clipboard external-link file-text layers panels-top-left message-square-text keyboard circle-help user-round cloud plug zap shield shield-alert command corner-down-left repeat-2 list-checks eye scan-text mouse-pointer-click audio-lines volume-2 volume-x printer triangle-alert ethernet-port history rotate-ccw panel-right-close panel-right-open plug-zap code-2 swatch-book network circle-dot circle-pause circle-play zoom-in zoom-out circle-x compass cable arrow-right-left layout-grid wrench workflow arrow-down-to-line info circle-small square-arrow-out-up-right square-arrow-right box badge-check circle-plus dots'.split(' ');
const map={};
for(const name of icons){
  const file=new URL('node_modules/lucide-static/icons/'+name+'.svg',import.meta.url);
  if(!fs.existsSync(file))continue;
  const str=fs.readFileSync(file,'utf8');map[name]=str.slice(str.indexOf('>',str.indexOf('<svg'))+1,str.indexOf('</svg>')).trim();
}
for(const k of ['google','github','youtube','gmail','googledrive','bing','duckduckgo']){
  const file=new URL('node_modules/simple-icons/icons/'+k+'.svg',import.meta.url);
  if(!fs.existsSync(file))continue;
  const str=fs.readFileSync(file,'utf8');map['brand-'+k]=str.match(/<path [^>]*>/g).join('');
}
fs.writeFileSync(new URL('icons.js',dir),'const ICONS = '+JSON.stringify(map)+';\n');
