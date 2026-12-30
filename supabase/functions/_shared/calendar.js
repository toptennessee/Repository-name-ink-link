(function(root){
'use strict';
const esc=v=>String(v??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const stamp=v=>{const d=new Date(v);if(!Number.isFinite(+d))throw Error('Invalid calendar date');return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')};
function fold(line){let result='',part='',bytes=0;for(const ch of line){const n=new TextEncoder().encode(ch).length;if(bytes+n>75){result+=part+'\r\n';part=' ';bytes=1}part+=ch;bytes+=n}return result+part}
function calendar(a){
 const start=new Date(a.starts_at),duration=Number(a.duration_minutes);if(!a.id||!Number.isInteger(duration)||duration<1||duration>1440)throw Error('Invalid appointment');
 const end=new Date(+start+duration*60000),title='Tattoo appointment · '+a.artist_name;
 const description=['Studio: '+a.address,a.prep?'Preparation: '+a.prep:'Ask your artist for preparation instructions.','Bring government-issued photo ID. Ask the studio for the private arrival link.','Calendar import is not identity or consent verification.'].join('\n');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ink Link Studio//Appointments//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT','UID:'+esc(a.id)+'@ink-link.studio','DTSTAMP:'+stamp(a.confirmed_at||a.starts_at),'DTSTART:'+stamp(start),'DTEND:'+stamp(end),'SUMMARY:'+esc(title),'LOCATION:'+esc(a.address),'DESCRIPTION:'+esc(description),'STATUS:'+(a.status==='cancelled'?'CANCELLED':'CONFIRMED'),'TRANSP:OPAQUE'];
 if(a.status==='confirmed')for(const [trigger,body] of [['-PT24H',a.prep||'Review preparation with your artist.'],['-PT2H','Bring photo ID. Studio: '+a.address+'; ask artist for arrival consent link.']])lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:'+trigger,'DESCRIPTION:'+esc(body),'END:VALARM');
 lines.push('END:VEVENT','END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
}
function google(a){const e=new Date(+new Date(a.starts_at)+Number(a.duration_minutes)*60000);return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Tattoo appointment · '+a.artist_name,dates:stamp(a.starts_at)+'/'+stamp(e),location:a.address,details:a.prep||'Ask the artist about preparation.'})}
const states='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const stateGuidance={TX:{note:'Texas: studio must verify age, date of birth and identification type in its required client record. Check required records and aftercare separately.',url:'https://www.dshs.texas.gov/tattoo-body-piercing-studios/licensing-requirements-tattoo-body-piercing-studios'},FL:{note:'Florida: studio must follow the applicable identification, client record and written/oral aftercare requirements. This adult-only form does not replace those records.',url:'https://www.floridahealth.gov/licensing-regulations/regulated-professions/tattooing/frequently-asked-questions/'},NY:{note:'New York: check applicable local health-department requirements as well as state law.',url:'https://www.health.ny.gov/community/body_art/'},CA:{note:'California: verify Safe Body Art Act and local enforcement-agency requirements with the studio before use.',url:'https://www.cdph.ca.gov/Programs/CEH/DFDCS/Pages/FDBPrograms/BodyArt.aspx'}};
function jurisdiction(state){return stateGuidance[state]||{note:'Verify state and local body-art requirements with the appropriate licensing authority. This workflow is not a statutory form.'}}
root.InkCalendar={calendar,google,states,jurisdiction};
if(typeof module!=='undefined')module.exports=root.InkCalendar;
})(typeof window!=='undefined'?window:globalThis);
