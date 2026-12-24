import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { enqueueWrite, queuedWrites, removeQueuedWrite, replayOwnerQueue } from "./offline-queue";
const owner = "00000000-0000-4000-8000-000000000001";
const friend = "00000000-0000-4000-8000-000000000002";
const id = "00000000-0000-4000-8000-000000000003";
beforeEach(async () => {
  for (const user of [owner,friend]) for (const entry of await queuedWrites(user)) await removeQueuedWrite(user,entry.key);
});
describe("durable offline writes", () => {
  it("persists changes and lists only the current owner's entries", async () => {
    await enqueueWrite(owner,{kind:"attendance",id,status:"Present"});
    await enqueueWrite(friend,{kind:"attendance",id,status:"Absent"});
    expect((await queuedWrites(owner)).map(e => e.action)).toEqual([{kind:"attendance",id,status:"Present"}]);
    expect((await queuedWrites(friend)).length).toBe(1);
  });
  it("replays in order, removes acknowledged writes, and retains failed writes", async () => {
    await enqueueWrite(owner,{kind:"task",id,status:"Done"});
    await enqueueWrite(owner,{kind:"task",id,status:"Pending"});
    const dispatch = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("offline"));
    await expect(replayOwnerQueue(owner,async () => owner,dispatch)).rejects.toThrow("offline");
    expect((await queuedWrites(owner)).map(e => e.action)).toEqual([{kind:"task",id,status:"Pending"}]);
    expect(await replayOwnerQueue(owner,async () => owner,async () => {})).toBe(1);
    expect(await queuedWrites(owner)).toEqual([]);
  });
  it("never sends an old user's writes after an account switch", async () => {
    await enqueueWrite(owner,{kind:"lab",id,status:"Completed"});
    const dispatch = vi.fn();
    await expect(replayOwnerQueue(owner,async () => friend,dispatch)).rejects.toThrow("Account changed");
    expect(dispatch).not.toHaveBeenCalled();
    expect((await queuedWrites(owner)).length).toBe(1);
  });
  it("does not let another user discard the owner's changes", async () => {
    await enqueueWrite(owner,{kind:"target",id,target:75});
    const entry = (await queuedWrites(owner))[0];
    if (!entry) throw new Error("Missing test entry");
    await removeQueuedWrite(friend,entry.key);
    expect((await queuedWrites(owner)).length).toBe(1);
  });
});
