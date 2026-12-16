import { describe, expect, it } from "vitest";
import { isOtherTabPulse, mutateRelationship, observePeople, predictRelationship, workingRelation } from "../src/v3/social/relationshipState";
import type { Person } from "../src/v3/social/socialApi";

const person = (id:string, visibility:Person["visibility"]="public"): Person => ({
  id, handle:id, displayName:id, visibility,
  relationship:{ isSelf:false, following:"none", followsYou:"none", friend:"none" },
});
function gate<T>() {
  let resolve!: (value:T)=>void, reject!: (e:unknown)=>void;
  const promise = new Promise<T>((ok,bad)=>{resolve=ok;reject=bad;});
  return {promise,resolve,reject};
}
describe("shared social interactions",()=>{
  it("predicts public vs private follows conservatively without granting friendship",()=>{
    expect(predictRelationship(person("a"),"follow")).toMatchObject({following:"accepted",friend:"none"});
    expect(predictRelationship(person("b","private"),"follow")).toMatchObject({following:"pending",friend:"none"});
    const unknown = {...person("u"),visibility:undefined};
    expect(predictRelationship(unknown,"follow").following).toBe("pending");
  });
  it("all mounted controls see a pending request and roll it back on denial, isolated by viewer",async()=>{
    const p=person("denied"), hold=gate<void>();
    const operation=mutateRelationship("viewer-a",p,"request_friend",()=>hold.promise);
    expect(workingRelation("viewer-a",p)?.next.friend).toBe("sent");
    expect(workingRelation("viewer-b",p)).toBeUndefined();
    await expect(mutateRelationship("viewer-a",p,"follow",async()=>{})).rejects.toThrow("already in progress");
    hold.reject(new Error("not accepting friend requests"));
    await expect(operation).rejects.toThrow("not accepting");
    expect(workingRelation("viewer-a",p)).toBeUndefined();
    expect(p.relationship.friend).toBe("none");
  });
  it("a late old projection cannot flicker the control backwards before authoritative reconciliation",async()=>{
    const p=person("sync"), old=gate<Person>();
    const startedBefore=observePeople(()=>old.promise,p=>[p]);
    await mutateRelationship("a",p,"follow",async()=>{});
    old.resolve({...p});
    expect(workingRelation("a",await startedBefore)?.next.following).toBe("accepted");
    // Visibility could have changed concurrently: server wins, never a derived access grant.
    const server=await observePeople(async()=>({...p,relationship:{...p.relationship,following:"pending" as const}}),p=>[p]);
    expect(workingRelation("a",server)).toBeUndefined();
    expect(server.relationship.following).toBe("pending");
  });
  it("never accepts an incoming request or grants a private follow back optimistically", () => {
    for (const followsYou of ["pending", "accepted"] as const) {
      const p = person("pal");
      p.relationship = { ...p.relationship, followsYou };
      expect(predictRelationship({ ...p, visibility: "private" }, "follow")).toMatchObject({ following: "pending", followsYou, friend: "none" });
      expect(predictRelationship(p, "follow")).toMatchObject({
        following: "accepted", followsYou, friend: followsYou === "accepted" ? "friends" : "none",
      });
    }
    const established = person("pal", "private");
    established.relationship = { ...established.relationship, followsYou: "accepted", following: "accepted", friend: "friends", legacyFriend: false };
    expect(predictRelationship(established, "follow")).toEqual(established.relationship);
    expect(predictRelationship(established, "unfollow")).toMatchObject({ following: "none", friend: "none" });
  });
  it("removing friendship and following affect independent axes",()=>{
    const p=person("pal");p.relationship={...p.relationship,friend:"friends",following:"accepted"};
    expect(predictRelationship(p,"remove_friend")).toMatchObject({friend:"none",following:"accepted"});
    expect(predictRelationship(p,"unfollow")).toMatchObject({friend:"friends",following:"none"});
    expect(predictRelationship(p,"block")).toBe(p.relationship);
  });
  it("rejects arbitrary broadcast messages; accepted pulses carry no user records",()=>{
    expect(isOtherTabPulse(null)).toBe(false);expect(isOtherTabPulse({profile:"private"})).toBe(false);
    expect(isOtherTabPulse({type:"refresh",sender:"other-tab"})).toBe(true);
  });
});
