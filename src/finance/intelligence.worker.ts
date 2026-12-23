import type { FinanceData } from "../types";
import { analyzeFinance, answerQuestion } from "./intelligence";

type Request = { id: number; data: FinanceData; question?: string };
const channel = self as unknown as { onmessage:(event:MessageEvent<Request>)=>void; postMessage:(message:unknown)=>void };
channel.onmessage = event => {
  const {id,data,question}=event.data;
  try{
    channel.postMessage(question===undefined?{id,analysis:analyzeFinance(data)}:{id,answer:answerQuestion(data,question)});
  }catch(e){channel.postMessage({id,error:e instanceof Error?e.message:String(e)});}
};
