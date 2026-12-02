import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceModule} from './source-module.mjs';
// business-logic imports reminder-utils; data: URLs cannot resolve relative imports, so inline it.
const reminders=sourceModule(readFileSync('src/reminder-utils.ts','utf8'));
const logic=await import(sourceModule(readFileSync('src/business-logic.ts','utf8').replace(/(['"])\.\/reminder-utils\1/,JSON.stringify(reminders))));
const {parseCsv,importRows,exportCsv,csvCell,parseDate,parseKind,parseAmount,normalizePhone,normalizePlate,contactLinks,fillTemplate,dayDiff,bucketOf,weekBuckets,dashboardStats,recordsCalendar}=logic;

// CSV: Excel (semicolon, BOM, quoted newlines) and comma files.
assert.deepEqual(parseCsv('\uFEFFclient;telefon\r\n"Pop; Ion";"07""22"\r\n"Multi\nline";x\r\n\r\n'),[['client','telefon'],['Pop; Ion','07"22'],['Multi\nline','x']]);
assert.deepEqual(parseCsv('a,b\n1,2'),[['a','b'],['1','2']]);
assert.equal(csvCell('=HYPERLINK("x")'),'"\'=HYPERLINK(""x"")"','formula injection is neutralised');
assert.equal(csvCell('-5'),"'-5");assert.equal(csvCell('a;b'),'"a;b"');assert.equal(csvCell(null),'');

assert.equal(parseDate('2027-01-05'),'2027-01-05');assert.equal(parseDate('5.1.2027'),'2027-01-05');assert.equal(parseDate('05/01/2027'),'2027-01-05');
assert.equal(parseDate('31.02.2027'),null);assert.equal(parseDate('tomorrow'),null);
assert.equal(parseKind('Rovinietă'),'ROV');assert.equal(parseKind('casco'),'CAS');assert.equal(parseKind(' Revizie '),'REV');assert.equal(parseKind('Altele'),'OTHER');assert.equal(parseKind('xyz'),null);
assert.equal(parseAmount('1.200,50 lei'),1200.5);assert.equal(parseAmount('1,200.50'),1200.5);assert.equal(parseAmount('1.200'),1200);assert.equal(parseAmount('99,9'),99.9);assert.equal(parseAmount(''),null);assert(Number.isNaN(parseAmount('-3')));

const {rows,error}=importRows(parseCsv('Nume;Nr auto;Tip;Scadență;Sumă;Email\nIon;b 1  abc;RCA;01.03.2027;1.200;ion@x.ro\n;X;ITP;bad;abc;nope\nAna;;Ceva;2027-01-01;;'));
assert.equal(error,'');assert.equal(rows.length,3);
assert.deepEqual([rows[0].client,rows[0].plate,rows[0].kind,rows[0].due_date,rows[0].amount,rows[0].errors],['Ion','B 1 ABC','RCA','2027-03-01',1200,[]]);
assert.equal(rows[1].errors.length,4,'client, date, amount and email errors are reported');
assert.equal(rows[2].errors.length,1);
assert.match(importRows(parseCsv('a;b\n1;2')).error,/client/);

const clients=[{id:'c1',name:'Ion',phone:'0722',email:'',notes:'',created_at:''}],vehicles=[{id:'v1',client_id:'c1',plate:'B 1 ABC',model:'',vin:''}];
const record=(id,due,extra={})=>({id,client_id:'c1',vehicle_id:'v1',kind:'RCA',label:'',due_date:due,amount:null,currency:'RON',status:'open',status_at:null,notes:'',created_at:'',...extra});
const csv=exportCsv([record('r1','2027-01-01',{notes:'=cmd'})],clients,vehicles);
assert(csv.startsWith('\uFEFFclient;'));assert(csv.includes("'=cmd"));
assert.equal(importRows(parseCsv(csv)).rows[0].notes,'=cmd','exported CSV re-imports without the guard prefix');

assert.equal(normalizePhone('0722 123 456'),'40722123456');assert.equal(normalizePhone('+40 722-123-456'),'40722123456');assert.equal(normalizePhone('0049 30 1234567'),'49301234567');assert.equal(normalizePhone('123'),'');
assert.equal(normalizePlate('  b  12 abc '),'B 12 ABC');
const links=contactLinks('0722 123 456','ion@example.com','Salut & bună');
assert.equal(links.whatsapp,'https://wa.me/40722123456?text=Salut%20%26%20bun%C4%83');assert.equal(links.phone,'tel:+40722123456');assert(links.email.startsWith('mailto:ion%40example.com?subject='));
assert.equal(contactLinks('','bad','x').email,'');
assert.equal(fillTemplate('Bună, {client}! {tip} {numar} . {necunoscut}',{client:'Ion',tip:'RCA',numar:''}),'Bună, Ion! RCA. {necunoscut}');

assert.equal(dayDiff('2027-03-01','2027-02-27'),2);assert.equal(bucketOf('2026-12-01','2026-12-02'),'overdue');assert.equal(bucketOf('2026-12-09','2026-12-02'),'week');assert.equal(bucketOf('2026-12-10','2026-12-02'),'month');assert.equal(bucketOf('2027-01-02','2026-12-02'),'later');
const records=[record('a','2026-11-30'),record('b','2026-12-03',{status:'contacted',amount:100}),record('c','2026-12-20',{status:'confirmed',amount:50,currency:'EUR'}),record('d','2026-12-04',{status:'lost'}),record('e','2027-06-01')];
const weeks=weekBuckets(records,'2026-12-02');assert.equal(weeks[0].start,'2026-11-30','weeks start on Monday');assert.equal(weeks[0].count,2,'lost records are not planned');
const events=[{action:'renewed',created_at:'2026-12-01T10:00:00Z'},{action:'renewed',created_at:'2026-10-01T10:00:00Z'},{action:'lost',created_at:'2026-11-20T10:00:00Z'},{action:'lost',created_at:'2026-01-01T10:00:00Z'}];
const stats=dashboardStats(records,events,'2026-12-02');
assert.deepEqual([stats.overdue,stats.week,stats.month,stats.renewedThisMonth,stats.conversion],[1,1,2,1,67]);
assert.deepEqual(stats.value30,{RON:100,EUR:50});assert.equal(stats.pipeline.lost,1);

const ics=recordsCalendar(records,clients,vehicles,[7,1]);
assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,4,'lost records are not exported');assert(ics.includes('TRIGGER:-P7D'));assert(ics.includes('B 1 ABC · Ion'));
console.log('PASS: Business CSV parsing/export with formula guard, import validation, dates, kinds, amounts, phones, contact links, templates, buckets, weekly plan, dashboard stats and calendar export.');
// Activities only offer their own types: no MTPL in a garage, only inspections at an ITP station.
const {activities,kindsFor,importRows:importFor,statusName}=logic;
assert(!activities.service.kinds.includes('RCA'));assert.deepEqual(activities.itp.kinds,['ITP','OTHER']);
assert.deepEqual(kindsFor('service',['RCA']),['REV','ITP','OTHER','RCA'],'existing records keep their type visible');
assert.deepEqual(importFor(parseCsv('client;data_scadenta;tip\nIon;2027-01-01;RCA'),activities.service.kinds).rows[0].errors.length,1);
assert.notEqual(statusName('confirmed','service'),statusName('confirmed','broker'));
console.log('PASS: Business activities restrict due-date types and adapt labels.');
