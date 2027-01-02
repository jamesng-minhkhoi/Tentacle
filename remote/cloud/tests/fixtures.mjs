import { DatabaseSync } from 'node:sqlite';
import { sqliteMigrate } from './migrate.mjs';
export function fixture(){
 const db=new DatabaseSync(':memory:');sqliteMigrate(db,0,2);
 db.exec(`
 INSERT INTO setting VALUES('synced-at','0'),('fixture-safe','synthetic only');
 INSERT INTO product(id,slug,name,folder_path,areas,created_at) VALUES('fixture-a','fixture-a','Tiếng Việt','/fixture-only/a','["growth"]',0),('fixture-b','fixture-b','B','/fixture-only/b','[]',0);
 INSERT INTO channel(id,organization_id,service,name,display_name,product_id,timezone,schedule) VALUES('ch1','fixture-org','threads','fixture','Fixture','fixture-a','Asia/Ho_Chi_Minh','{}');
 INSERT INTO asset(id,product_id,kind,name,file,mime,width,height,source,created_at) VALUES('asset1','fixture-a','image','Ảnh','fixture.png','image/png',1,1,'fixture',0);
 INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) VALUES('voice','fixture-a','taste','Never use: raw','fixture',0),('never','fixture-a','taste','Never guess','fixture',0),('rule','fixture-a','taste','Original','fixture',0),('hook','fixture-a','pick','Hook','fixture',0),('starter:fixture-a:threads:evening','fixture-a','rule','Evening','fixture',0);
 INSERT INTO format(id,name,type,example,why,has_image,source,created_at) VALUES('fmt','Fixture','reply','Example','Test',0,'fixture',0);
 INSERT INTO draft(id,product_id,title,caption,media,channel_ids,created_at,updated_at) VALUES('d1','fixture-a','Draft','Ảnh thật','[{"file":"fixture.png","mime":"image/png","width":1,"height":1}]','["ch1"]',0,0);
 INSERT INTO remix_session(id,product_id,format_id,asset_id,rounds,learned,draft_id,created_at,updated_at) VALUES('rem1','fixture-a','fmt','asset1','[]','[]','d1',0,0);
 INSERT INTO post(id,group_id,product_id,channel_id,title,caption,media,state,created_at) VALUES('post1','g','fixture-a','ch1','Fixture','Đây là nội dung','[]','sent',0),('post2','g','fixture-a','ch1','Ambiguous','hello https://example.invalid/đ','[]','sent',0),('post3','g','fixture-a','ch1','More','hello','[]','sent',0);
 INSERT INTO metric_day VALUES('post1','2027-01-01','{"views":5}');
 INSERT INTO search_day VALUES('fixture-a','fixture','clicks','2027-01-01',1.25);
 `);
 sqliteMigrate(db,2,10);
 db.exec(`UPDATE post SET more='[{"text":"こんにちは"}]' WHERE id='post3'`);
 sqliteMigrate(db,10,12);
 // Mirrors source index.ts post-language backfill for actual fixture scripts; source algorithm recognizes
 // unambiguous scripts, removes URLs, joins caption and more. Full source function not reimplemented here.
 const languageOf=text=>{const clean=text.normalize('NFC').replace(/https?:\/\/\S+/g,' ');if(/[\u3040-\u309f\u30a0-\u30ff]/.test(clean))return 'ja';if(/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(clean))return 'vi';return null};
 for(const row of db.prepare('SELECT id,caption,more FROM post WHERE language IS NULL').all()){const lang=languageOf([row.caption,...JSON.parse(row.more).map(p=>p.text??'')].join('\n'));if(lang)db.prepare('UPDATE post SET language=? WHERE id=? AND language IS NULL').run(lang,row.id)}
 db.exec(`
 UPDATE product SET languages='["vi","en"]', language='vi' WHERE id='fixture-a';
 UPDATE asset SET topic='fixture-topic',language='vi' WHERE id='asset1';
 UPDATE format SET edited=1,languages='["vi"]',examples='{"vi":{"one":"Ví dụ"}}' WHERE id='fmt';
 UPDATE draft SET language='vi',hook='hook',removed_at=42 WHERE id='d1';
 INSERT INTO knowledge_topic VALUES('fixture-topic','fixture-a','Synthetic',NULL);
 INSERT INTO release_decision VALUES('asset1','fixture-line');
 INSERT INTO place(id,name,url,region,kind,cost,barrier,fits,priority,verified) VALUES('place1','Fixture','https://example.invalid/','fixture','group','free','open','[]',1,'fixture');
 INSERT INTO place_skip VALUES('skip1','Fixture','https://example.invalid/skipped','fixture');
 INSERT INTO place_use(place_id,product_id,state,updated_at) VALUES('place1','fixture-a','recorded',0);
 INSERT INTO lock VALUES('fixture-lock','fixture-owner',1);
 INSERT INTO batch(id,product_id,items,created_at) VALUES('batch1','fixture-a','[]',0);
 INSERT INTO autopilots(id,product_id,recipe,zone,at_time,budget,enabled_at) VALUES('ap1','fixture-a','fixture','UTC','09:00',2,1);
 INSERT INTO runners VALUES('fixture-runner','offline',0);
 INSERT INTO autopilot_runs(id,job,slot,created,dry,budget) VALUES('run1','ap1',1,1,1,2);
 UPDATE autopilot_runs SET fence=1,worker='fixture-runner',state='running',expires=1 WHERE id='run1';
 UPDATE autopilot_runs SET state='done',digest='fixture-digest',output='fixture output' WHERE id='run1';
 INSERT INTO approvals VALUES('run1','fixture-digest',1);
 INSERT INTO outward_actions VALUES('run1','fixture-digest','UNKNOWN');
 INSERT INTO autopilot_runs(id,job,slot,created,dry,budget) VALUES('run2','ap1',2,1,1,2);
 `);
 return db;
}
