import { describe, expect, it } from "vitest";
import { attendanceProjection, effectiveClasses, isolateAttendance, scopedScheduleIds, type AttendanceScope, type VersionedSlot } from "./student-os";
const scope: AttendanceScope = {semesterId:"semester-4", timetableVersionId:"v4", scheduleIds:["new"], startsOn:"2027-01-01", endsOn:"2027-06-30"};
describe("semester attendance isolation", () => {
  it("never includes legacy records even when date and subject match", () => {
    expect(isolateAttendance([
      {class_schedule_id:"old", attendance_date:"2027-01-04"},
      {class_schedule_id:"new", attendance_date:"2027-01-04"},
      {class_schedule_id:"new", attendance_date:"2026-12-31"},
    ], scope)).toEqual([{class_schedule_id:"new", attendance_date:"2027-01-04"}]);
  });
  it("fails closed with no approved version or membership", () => {
    expect(scopedScheduleIds({...scope,timetableVersionId:""})).toEqual([]);
    expect(scopedScheduleIds({...scope,scheduleIds:[]})).toEqual([]);
    expect(scopedScheduleIds(scope,"2027-07-01")).toEqual([]);
  });
});
describe("attendance calculator", () => {
  it("uses only present and absent counts", () => {
    expect(attendanceProjection(6,4,75)).toEqual({percentage:60,required:6,canMiss:0});
    expect(attendanceProjection(8,2,75)).toEqual({percentage:80,required:0,canMiss:0});
    expect(attendanceProjection(10,0,75).canMiss).toBe(3);
  });
  it("does not promise a finite path to 100 percent after an absence", () => {
    expect(attendanceProjection(6,1,100).required).toBeNull();
    expect(attendanceProjection(0,0,75)).toEqual({percentage:null,required:0,canMiss:0});
  });
  it("rejects invalid class counts and targets", () => {
    expect(() => attendanceProjection(-1,0,75)).toThrow();
    expect(() => attendanceProjection(1,0,0)).toThrow();
    expect(() => attendanceProjection(1.5,0,75)).toThrow();
  });
});
const slot: VersionedSlot = {id:"one",versionId:"v4",subjectId:"math",weekday:"Monday",start:"09:00",end:"09:50"};
describe("versioned class exceptions", () => {
  it("cancels only the matching date and version", () => {
    expect(effectiveClasses("v4","2027-01-04","Monday",[slot],[{kind:"cancel",slotId:"one",versionId:"v4",date:"2027-01-04"}])).toEqual([]);
    expect(effectiveClasses("v4","2027-01-11","Monday",[slot],[{kind:"cancel",slotId:"one",versionId:"v4",date:"2027-01-04"}])).toEqual([slot]);
  });
  it("keeps replacement and extra occurrences independently identifiable", () => {
    const replacement = {...slot,id:"replacement",subjectId:"cs"};
    const extra = {...slot,id:"extra",start:"10:00",end:"10:50"};
    expect(effectiveClasses("v4","2027-01-04","Monday",[slot],[{kind:"replace",slotId:"one",versionId:"v4",date:"2027-01-04",replacement},{kind:"extra",versionId:"v4",date:"2027-01-04",slot:extra}])).toEqual([replacement,extra]);
  });
  it("rejects cross-version replacement and competing exceptions", () => {
    expect(() => effectiveClasses("v4","2027-01-04","Monday",[slot],[{kind:"replace",slotId:"one",versionId:"v4",date:"2027-01-04",replacement:{...slot,id:"two",versionId:"v3"}}])).toThrow();
    expect(() => effectiveClasses("v4","2027-01-04","Monday",[slot],[{kind:"cancel",slotId:"one",versionId:"v4",date:"2027-01-04"},{kind:"cancel",slotId:"one",versionId:"v4",date:"2027-01-04"}])).toThrow();
  });
});
