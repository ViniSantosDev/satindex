import test from 'node:test';
import assert from 'node:assert/strict';
import { openCamera, stopStream, captureFrame } from '../src/main/resources/static/js/services/camera-service.js';
import { parseReceiptText } from '../src/main/resources/static/js/domain/receipt-parser.js';
test('camera requests video only and prefers rear camera', async () => {
  const stream = {}; assert.equal(await openCamera({getUserMedia: async c => {assert.equal(c.audio,false);assert.equal(c.video.facingMode.ideal,'environment');return stream;}}),stream);
});
test('missing camera rejects', async () => {await assert.rejects(openCamera({}), /indisponível/);});
test('all tracks stopped', () => {let count=0;stopStream({getTracks:()=>[{stop:()=>count++},{stop:()=>count++}]});assert.equal(count,2);stopStream();});
test('capture uses frame dimensions and JPEG', async () => {const blob=new Blob(['test'],{type:'image/jpeg'});const canvas={getContext:()=>({drawImage:()=>{}}),toBlob:(cb,type)=>{assert.equal(type,'image/jpeg');cb(blob);}};assert.equal(await captureFrame({videoWidth:4000,videoHeight:2000},()=>canvas),blob);assert.equal(canvas.width,2400);assert.equal(canvas.height,1200);});
test('capture rejects unready video', async () => {await assert.rejects(captureFrame({videoWidth:0,videoHeight:0}),/Aguarde/);});
test('parser remains usable as a module',()=>{const r=parseReceiptText('ARROZ 5KG 24,90');assert.equal(r.items[0].total,24.9);});
