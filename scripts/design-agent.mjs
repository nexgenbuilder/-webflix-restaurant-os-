import {readFile,writeFile} from 'node:fs/promises';import {createBrief,prepareProposal,review,changeSummary,capabilities} from '../premium/agent.mjs';
const [cmd,...args]=process.argv.slice(2);const read=async f=>JSON.parse(await readFile(f,'utf8'));const emit=async (data,path)=>path?writeFile(path,JSON.stringify(data,null,2)+'\n',{flag:'wx'}):console.log(JSON.stringify(data,null,2));
try{
 if(cmd==='capabilities'&&args.length<=1)await emit(capabilities(),args[0]);
 else if(cmd==='brief'&&args.length>=1&&args.length<=2)await emit(await createBrief(await read(args[0]),null),args[1]);
 else if(cmd==='review'&&args.length>=1&&args.length<=2)await emit(review(await read(args[0])),args[1]);
 else if(cmd==='propose'&&args.length===3){const before=await read(args[0]),next=await prepareProposal(await read(args[1]),before),report=review(next);if(report.blockers)throw Error('Proposal has structural blockers');await emit(next,args[2]);console.log(JSON.stringify({changes:changeSummary(before,next),report},null,2));}
 else throw Error('Usage: capabilities [output] | brief bundle [output] | review bundle [output] | propose base proposal NEW-output-file');
}catch(e){console.error(e.message);process.exitCode=1;}
