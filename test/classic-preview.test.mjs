import test from 'node:test';
import assert from 'node:assert/strict';
import {previewFrame} from '../src/lib/split-preview.ts';
import {classicOrder, previewName, pickerSrcSet} from '../src/lib/splitter-pool.ts';

test('the preview reserves room for the stands without scaling either axis independently', () => {
  for (const [width,height,tall] of [[5120,1440,false],[7680,1440,false],[2560,2880,true],[4000,2560,false]]) {
    for (const arrange of [false,true]) {
      const {cw,ch,padX,padTop,drawScale}=previewFrame(width,height,tall,arrange);
      assert.ok(cw <= 1180 && ch <= (tall ? 480 : 416));
      assert.equal(cw - 2*padX,Math.round(drawScale*width));
      const below = ch - padTop - Math.round(drawScale*height);
      assert.ok(below >= (tall || arrange ? 38 : 76));
    }
  }
});

test('classic picks keep the filtered set and preserve the order of the other wallpapers', () => {
  const aurora = {slug:'dual-nordic-icy-fjord-subtle-aurora-night-32x9',title:'Aurora over a fjord'};
  const forest = {slug:'green',title:'Forest'};
  const rock = {slug:'rock',title:'Rock'};
  const source = [forest,aurora,rock];
  assert.deepEqual(classicOrder(source),[aurora,forest,rock]);
  assert.deepEqual(source,[forest,aurora,rock]);
  assert.deepEqual(classicOrder([forest]),[forest]);
  assert.equal(previewName(aurora),'Northern lights');
  assert.equal(previewName(forest),'Forest');
});

test('three equal screens use the full panorama without enlarging it at default zoom', async () => {
  const { getSplitterPage } = await import('../src/lib/splitter-pages.ts');
  const { resolveSplitterPreset, computeMultiSplitLayout } = await import('../src/lib/tools-math.ts');
  const page = getSplitterPage('triple-monitor-splitter');
  assert.equal(page.defaultPreset,'triple-1080p');
  assert.equal(page.defaultBezel,0);
  for (const [id,imgW,imgH] of [['triple-1080p',5760,1080],['triple-1440p',7680,1440],['triple-4k',11520,2160]]) {
    const preset = resolveSplitterPreset(id);
    const layout = computeMultiSplitLayout({...preset,imgW,imgH,zoom:100,panX:0,panY:0,align:'center'});
    assert.equal(layout.totalW,imgW);
    assert.equal(layout.totalH,imgH);
    assert.deepEqual(layout.monitors.map(m => m.src.sw), [imgW/3,imgW/3,imgW/3]);
  }
});

test('a MacBook with a 4K monitor favors detail over panorama width', async () => {
  const {resolveSplitterPreset} = await import('../src/lib/tools-math.ts');
  const {resolveSplitterPool} = await import('../src/lib/splitter-pool.ts');
  const setup = resolveSplitterPreset('mac-14-4k');
  const base = {title:'Panorama',orientation:'landscape',category:'nature'};
  const list = [{...base,slug:'wide',width:5760,height:1080},{...base,slug:'taller',width:5120,height:1440}];
  const result = resolveSplitterPool(list,{category:'32-9',sharpOnly:true,setup});
  assert.equal(result.items[0].slug,'taller');
});

test('splitter keeps wide thumbnails sharp after cover cropping', () => {
  const thumb = '/wallpapers/test/thumb.webp';
  assert.equal(pickerSrcSet({thumb, width:5760, height:1080}), '/wallpapers/test/preview.webp 1x');
  assert.equal(pickerSrcSet({thumb, width:5120, height:1440}), '/wallpapers/test/preview.webp 2x');
  assert.equal(pickerSrcSet({thumb, width:3840, height:2160}), '');
  assert.equal(pickerSrcSet({thumb:'/custom.webp', width:5760, height:1080}), '');
});
