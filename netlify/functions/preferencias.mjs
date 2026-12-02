import {createClient} from "@supabase/supabase-js";
import {validar} from "./preferencias-lib.mjs";
export const handler = async event => {
 const reply=(statusCode,d)=>({statusCode,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(d)});
 if(event.httpMethod!=="POST") return reply(405,{erro:"Método não permitido."});
 let b,p;
 try { b=JSON.parse(event.body); if(!["ler","salvar"].includes(b.acao)||![b.endpoint,b.keys?.auth,b.keys?.p256dh].every(x=>typeof x==="string"&&x.length>0)) throw Error(); if(b.acao==="salvar") p=validar(b.preferencias); } catch {return reply(400,{erro:"Dados inválidos."});}
 try {
 const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SECRET_KEY);
 const tabela=db.from("push_subscriptions");
 const q=b.acao==="salvar"?tabela.update({preferencias:p}):tabela.select("preferencias");
 let filtro=q.eq("endpoint",b.endpoint).eq("auth",b.keys.auth).eq("p256dh",b.keys.p256dh).eq("ativo",true);
 if(b.acao==="salvar") filtro=filtro.select("preferencias");
 const {data,error}=await filtro.maybeSingle(); if(error) throw error;
 return data?reply(200,{sucesso:true,preferencias:data.preferencias}):reply(404,{erro:"Ative os lembretes automáticos primeiro."});
 } catch(e){console.error("Preferências:",e.code||e.name);return reply(500,{erro:"Não foi possível acessar as preferências."});}
};
