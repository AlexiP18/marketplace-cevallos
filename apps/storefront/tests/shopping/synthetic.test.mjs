import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
const code = ts.transpileModule(readFileSync(new URL('../../src/features/shopping/audio/synthetic.ts', import.meta.url),'utf8'), {compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const load = suffix => import(`data:text/javascript;base64,${Buffer.from(code+'\n//'+suffix).toString('base64')}`);
test('native feedback uses the requested tones, durations and vibration without network audio', async () => {
    const frequencies=[],durations=[],gains=[],vibrations=[];
    const originalNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator'),originalAudio=globalThis.AudioContext;
    globalThis.AudioContext=class {
        currentTime=1;
        resume(){return Promise.resolve();}
        createOscillator(){let start;return {frequency:{setValueAtTime(value){frequencies.push(value);}},connect(){},start(value){start=value;},stop(value){durations.push(value-start);}};}
        createGain(){return {gain:{setValueAtTime(value){gains.push(value);},exponentialRampToValueAtTime(){}},connect(){}};}
    };
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{vibrate(value){vibrations.push(value);}}});
    try {
        const {synthesize}=await load('supported');synthesize('click');synthesize('success');synthesize('error');
        assert.deepEqual(frequencies,[600,880,1174,240]);
        for(const [i,expected] of [0.025,0.035,0.035,0.09].entries())assert.ok(Math.abs(durations[i]-expected)<0.00001);
        assert.deepEqual(gains,[0.04,0.04,0.04,0.04]);assert.deepEqual(vibrations,[25,[40,30,40]]);
        globalThis.AudioContext=undefined;
        const unsupported=await load('unsupported');assert.doesNotThrow(()=>unsupported.synthesize('success'));
    } finally {
        globalThis.AudioContext=originalAudio;
        if(originalNavigator)Object.defineProperty(globalThis,'navigator',originalNavigator);else delete globalThis.navigator;
    }
});
