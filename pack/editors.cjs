'use strict';
const fs=require('node:fs'),path=require('node:path');
const vendor=path.join(__dirname,'../app/ui/vendor');
fs.mkdirSync(vendor,{recursive:true});
const files={
 'tesseract.js/dist/tesseract.min.js':'ocr.js',
 'tesseract.js/dist/worker.min.js':'ocr-worker.js',
 'tesseract.js/dist/tesseract.min.js.LICENSE.txt':'ocr-bundle-notices.txt',
 'tesseract.js/dist/worker.min.js.LICENSE.txt':'ocr-worker-notices.txt',
 'tesseract.js/LICENSE.md':'ocr-license.txt',
 'tesseract.js-core/LICENSE':'ocr-core-license.txt',
 'tesseract.js-core/tesseract-core-lstm.wasm.js':'ocr-core.js',
 '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz':'eng.traineddata.gz',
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

