// Synthetic test inputs only. The same eight Tally headings are used by both profiles.
const packet = (name,handle,bio,styles,palette,coverups,minimum,booking,portfolio,flash) => ({
 identity:{name,handle}, bioStyles:{bio,styles,palette}, boundaries:{coverups,minimum,currency:'USD',booking,prep:'Synthetic prep note'},
 portfolio:{approved:true,links:[portfolio]}, flash:flash.map(([title,type,size,style,price,placement])=>({title,type,size,style,price,placement,approved:true})),
 routing:{email:handle+'@example.test',destination:'owner request inbox'}, publication:{approval:'isolated test only'}, success:'Own link, three designs, custom request, exclusive hold, private pass'
});
module.exports=[
 packet('Pilot Ash','pilot.ash','Synthetic blackwork and illustrative studio',['blackwork','illustrative'],'black_gray','case',150,'Weekdays by request','https://example.test/ash/portfolio',[
 ['Ash moth','exclusive','3 × 5 in','blackwork',250,'Forearm'],['Ash dagger','repeatable','2 × 4 in','illustrative',180,'Calf'],['Ash raven','exclusive','4 × 6 in','blackwork',350,'Upper arm']]),
 packet('Pilot Prism','pilot.prism','Synthetic color traditional studio',['traditional','fine_line'],'color','no',100,'Weekends by request','https://example.test/prism/portfolio',[
 ['Prism rose','exclusive','3 × 3 in','traditional',200,'Shoulder'],['Prism star','repeatable','2 × 2 in','fine_line',120,'Wrist'],['Prism swallow','exclusive','5 × 4 in','traditional',300,'Thigh']])
];
