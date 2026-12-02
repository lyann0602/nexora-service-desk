export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
 const response=await fetch(`/api${path}`,{...options,credentials:'same-origin',headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(body?.error || `HTTP ${response.status}`);
 return body as T;
}
export function post<T>(path:string,payload:unknown){return api<T>(path,{method:'POST',body:JSON.stringify(payload)})}
export function patch<T>(path:string,payload:unknown){return api<T>(path,{method:'PATCH',body:JSON.stringify(payload)})}
