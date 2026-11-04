import { expect, it } from "vitest";
import { forecastWriteup } from "./forecast-narrative";
import type { Forecast } from "./prediction-engine";

it("selected buy/sell summaries interpret quarterback evidence in the correct direction",()=> {
  const context={key:"quarterback" as const,group:"Context" as const,label:"QB fit",value:"6 paired games",score:80,detail:"The replacement throws 40 attempts versus 30 and targets this receiver more",scale:"context" as const};
  const f={id:"wr",player:{name:"Receiver"},pos:"WR",call:"sell_high",confidence:75,evidence:[context],support:[],against:[context],script:[]} as unknown as Forecast;
  const buy=forecastWriteup(f,{call:"buy_low"});
  const sell=forecastWriteup(f,{call:"sell_high"});
  expect(buy.evidence).toHaveLength(1);
  expect(buy.counter).toBeNull();
  expect(sell.evidence).toHaveLength(0);
  expect(sell.counter).not.toBeNull();
});