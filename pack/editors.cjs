'use strict';
const fs=require('node:fs'),path=require('node:path');
const vendor=path.join(__dirname,'../app/ui/vendor');
fs.mkdirSync(vendor,{recursive:true});
const files={
 'pdfjs-dist/build/pdf.min.mjs':'pdf.mjs',
 'pdfjs-dist/build/pdf.worker.min.mjs':'worker.mjs',
 'pdfjs-dist/LICENSE':'pdf-js-license.txt',
 'fflate/umd/index.js':'zip.js',
 'fflate/LICENSE':'fflate-license.txt',
 'pdf-lib/dist/pdf-lib.min.js':'pdf-lib.js',
 'pdf-lib/LICENSE.md':'pdf-lib-license.txt'
};
for(const [key,name] of Object.entries(files)){
  fs.copyFileSync(path.join(__dirname,'node_modules',key),path.join(vendor,name));
}
for(const dir of ['standard_fonts','cmaps','wasm'])fs.cpSync(path.join(__dirname,'node_modules/pdfjs-dist',dir),path.join(vendor,dir),{recursive:true});

