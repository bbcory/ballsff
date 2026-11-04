import { describe,it,expect } from 'vitest';
import { consensusRanks,moveRank,rankingSaveSchema,rankingEditable } from '../src/lib/creator-rankings';
const e=(id:string)=>({id,name:id,pos:'WR',team:'SEA',headshot:null,espnId:null,tier:1,note:''});
describe('creator rankings',()=>{
 it('locks pending submissions while allowing private revisions after approval',()=>{expect(rankingEditable('pending')).toBe(false);expect(rankingEditable('approved')).toBe(true);expect(rankingEditable('draft')).toBe(true);expect(rankingEditable('rejected')).toBe(true);});
 it('weights approved analyst ranks without changing points',()=>{const rows=consensusRanks([{entries:[e('a'),e('b')],weight:2},{entries:[e('b'),e('a')],weight:1}]);expect(rows[0]?.id).toBe('a');expect(rows[0]?.average).toBeCloseTo(4/3);expect(rows[0]?.best).toBe(1);expect(rows[0]?.worst).toBe(2);});
 it('penalizes unlisted players with next rank and exposes coverage',()=>{const rows=consensusRanks([{entries:[e('a'),e('b')],weight:1},{entries:[e('b')],weight:1}]);expect(rows.find(x=>x.id==='a')?.average).toBe(1.5);expect(rows.find(x=>x.id==='a')?.coverage).toBe(1);expect(rows.find(x=>x.id==='a')?.analysts).toBe(2);});
 it('moves one athlete without duplicates',()=>{expect(moveRank(['a','b','c'],0,2)).toEqual(['b','c','a']);expect(moveRank(['a'],0,-1)).toEqual(['a']);});
 it('rejects duplicate athletes in a personal board',()=>{expect(rankingSaveSchema.safeParse({id:null,revision:1,title:'My board',season:2026,week:9,kind:'week',preset:'ppr',entries:[e('a'),e('a')],submit:false}).success).toBe(false);});
 it('requires a real week for weekly boards',()=>{expect(rankingSaveSchema.safeParse({id:null,revision:1,title:'My board',season:2026,week:0,kind:'week',preset:'ppr',entries:[e('a')],submit:false}).success).toBe(false);});
});