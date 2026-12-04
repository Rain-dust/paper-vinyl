// Bundle the selected img2threejs Group factory for the project's local Three.js import map.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,basename,resolve,extname} from 'node:path';

const [input,name,output]=process.argv.slice(2);
if(!input||!output||!/^[$A-Z_a-z][$\w]*$/.test(name)||extname(output)!=='.js'){
 throw new Error('Usage: node bundle_factory.mjs factory.ts createYourModel project/prop.js');
}
const source=resolve(input),dest=resolve(output);
const requireBuild=createRequire(source);
const esbuild=requireBuild('esbuild');
const result=await esbuild.build({
 stdin:{contents:'export { '+name+' as createProp } from '+JSON.stringify('./'+basename(source))+';',
        resolveDir:dirname(source),loader:'ts'},
 bundle:true,format:'esm',target:'es2020',platform:'browser',write:false,treeShaking:true,
 legalComments:'inline',plugins:[{name:'project-three',setup(build){
  build.onResolve({filter:/^three$/},()=>({path:'three',external:true}));
 }}]
});
await mkdir(dirname(dest),{recursive:true});
await writeFile(dest,result.outputFiles[0].contents,{flag:'wx'});
console.log(dest);
