'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
const {version}=require('../app/package.json');
const root='https://github.com/uniqueopensource/Vey';
const server={
  $schema:'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
  name:'io.github.uniqueopensource/vey',title:'Vey Browser',
  description:'Control separate Vey browser tabs and review form edits. Requires Vey on Windows x64.',
  repository:{url:root,source:'github'},version,
  packages:[{registryType:'mcpb',identifier:root+'/releases/download/v'+version+'/Vey.mcpb',
    fileSha256:crypto.createHash('sha256').update(fs.readFileSync('Vey.mcpb')).digest('hex'),transport:{type:'stdio'}}]
};
fs.writeFileSync('server.json',JSON.stringify(server,null,2)+'\n');
