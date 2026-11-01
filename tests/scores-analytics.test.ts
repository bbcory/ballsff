import { describe,it,expect } from 'vitest';
import { numericStat,metricPoints,metricRank,metricPercentile,type SportEntity } from '../src/lib/scores-analytics';
const entities:SportEntity[]=[{id:'a',name:'A',detail:'WR',image:'',team:'X',values:{yards:100,td:2,gp:3}},{id:'b',name:'B',detail:'RB',image:'',team:'Y',values:{yards:50,td:0,gp:5}},{id:'c',name:'C',detail:'WR',image:'',team:'Z',values:{td:1,gp:1}}];
describe('Scores real-stat analytics',()=>{
 it('keeps missing and compound statistics unavailable',()=>{expect(numericStat('-')).toBeNull();expect(numericStat('1:23')).toBeNull();expect(numericStat('12-5')).toBeNull();expect(numericStat('')).toBeNull();});
 it('preserves real zeros, signed values and numeric percentages',()=>{expect(numericStat('0')).toBe(0);expect(numericStat('E')).toBe(0);expect(numericStat('-3')).toBe(-3);expect(numericStat('1,234')).toBe(1234);expect(numericStat('45.2%')).toBe(45.2);});
 it('pairs only entities with both axes and applies position/sample filters',()=>{expect(metricPoints(entities,'yards','td','',0,undefined).map(p=>p.id)).toEqual(['a','b']);expect(metricPoints(entities,'yards','td','WR',3,'gp').map(p=>p.id)).toEqual(['a']);expect(metricPoints(entities,'yards','td','WR',4,'gp')).toEqual([]);});
 it('ranks using the actual selected metric and favorable direction',()=>{expect(metricRank(entities,'td').map(p=>p.id)).toEqual(['a','c','b']);expect(metricRank(entities,'td',true).map(p=>p.id)).toEqual(['b','c','a']);});
 it('ranks only loaded peers with neutral ties',()=>{expect(metricPercentile(2,[0,1,2])).toBe(83);expect(metricPercentile(0,[0,1,2],true)).toBe(83);expect(metricPercentile(1,[1,1])).toBe(50);expect(metricPercentile(1,[])).toBeNull();});
});
