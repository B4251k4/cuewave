import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recommendedCanvas} from '../public/obs-canvas.js';
test('OBS recommendations fit measured horizontal and vertical widgets plus their animation bounds',()=>{
 assert.deepEqual(recommendedCanvas(600,104,{enter:'fade',exit:'fade'}),{width:672,height:176});
 assert.deepEqual(recommendedCanvas(270,470,{glow:true}),{width:366,height:566});
 const slide=recommendedCanvas(600,104,{enter:'left',exit:'bottom'});assert.ok(slide.width>=600+240);assert.ok(slide.height>=104+180);
 const shrink=recommendedCanvas(600,104,{enter:'shrink'});assert.ok(shrink.width>600*1.5);assert.ok(shrink.height>104*1.5);
 assert.equal(recommendedCanvas(NaN,104),null);assert.equal(recommendedCanvas(600,0),null);
});
