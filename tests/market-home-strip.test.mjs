import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {marketWeekKey} from '../public/assets/market/eastern-week.js';
import * as history from '../public/assets/market/history-model.js';

const source = await readFile(new URL('../public/assets/market/exact-view.js',import.meta.url),'utf8');
function node() {
  return {
    children: [], setAttribute(k,v){this[k]=v;},
    appendChild(child){this.children.push(child);},
    replaceChildren(...children){this.children=children;},
  };
}
function cardText(child) {
  return [child.href,child.textContent,...child.children.map(cardText)].join(' ');
}
function render(data) {
  const strip = node(), note = node();
  const document = {currentScript:{src:'https://example.org/market/exact-view.js'},
    createElement:node, getElementById:id=>id==='mi-strip'?strip:id==='mi-strip-note'?note:null};
  const model={currentWeek:'2026-12-21',coverageComplete:false,live:[],winners:[],items:[],...data};
  runInNewContext(source,{document,URL,URLSearchParams,AbortSignal,fetch:async()=>null,window:{EnthusiaMarketWeeklyCard:()=>({}),EnthusiaMarketDesignModel:model,EnthusiaMarketHistory:{...history,marketWeekKey}}});
  return {cards:strip.children.map(cardText),note};
}

test('partial sales show recorded leaders and daily prices without declaring a winner',()=>{
  const {cards,note}=render({live:[{name:'stall1',gold:9477}],winners:[{name:'stall2',week:'2026-12-14',gold:11856}],
    items:[{name:'Golden Carrot',d1:15.7,price24h:0.08,price:1.19},{name:'Stone',d1:-6,price:2}]});
  assert.equal(cards.length,4);
  assert.match(cards[0],/11,856/);
  assert.match(cards[1],/9,477/);
  assert.match(note.textContent,/recorded sales only/);
  assert.doesNotMatch(cards.join(''),/STALL OF THE WEEK|winner|30 days/i);
  assert.match(cards[2],/#price=Golden%20Carrot/);
  assert.match(cards[2],/0\.08 raw gold/);
  assert.match(cards[3],/24h/i);
});

test('missing weeks and sparse price history do not hide available cards',()=>{
  const {cards,note}=render({winners:[{name:'stall9',week:'2026-12-07',gold:900}],
    items:[{name:'Stone',d7:10,price:2}]});
  assert.equal(cards.length,1);
  assert.match(cards[0],/Stone/);
  assert.equal(note.textContent,undefined);
  assert.doesNotMatch(cards[0],/stall9/i);
  assert.match(render({}).cards[0],/market.html/);
});

test('only a confirmed award for last week gets the Stall of the Week title',()=>{
  const weeklyAward={coverageComplete:true,week:'2026-12-14',winner:{name:'stall3',gold:900}};
  const {cards,note}=render({coverageComplete:true,weeklyAward});
  assert.match(cards[0],/STALL OF THE WEEK/);
  assert.equal(note.hidden,true);
  const wrongWeek=render({weeklyAward:{...weeklyAward,week:'2026-12-07'}});
  assert.doesNotMatch(wrongWeek.cards[0],/STALL OF THE WEEK/);
});
