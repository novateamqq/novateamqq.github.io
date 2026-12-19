/* NOVA NEXT visual demo data only. member_id is stable; nick is display-only. */
window.NOVA_NEXT_DEMO_MEMBERS = [
 {member_id:"NOVA-M-0001",nick:"Astra_One",rank:4,rankName:"Зірка",contributionTotal:485000,contributionCount:12,award:"Зоряний маршрут",awardIcon:"🚀",artifactKey:"NOVA-M-0001",joined:"2025-02-14",story:"Послідовний шлях розвитку та підтримки команди."},
 {member_id:"NOVA-M-0002",nick:"Orion_Seven",rank:6,rankName:"Сузір’я",contributionTotal:920000,contributionCount:21,award:"Серце орбіти",awardIcon:"💛",artifactKey:"NOVA-M-0002",joined:"2024-11-03",story:"Регулярна участь у спільних справах NOVA."},
 {member_id:"NOVA-M-0003",nick:"Nova_Ray",rank:3,rankName:"Комета",contributionTotal:275000,contributionCount:6,award:"Перший імпульс",awardIcon:"✨",artifactKey:"NOVA-M-0003",joined:"2025-06-21",story:"Перші зафіксовані кроки власного маршруту."},
 {member_id:"NOVA-M-0004",nick:"Luna_Core",rank:8,rankName:"Планета",contributionTotal:1430000,contributionCount:34,award:"Гравітація NOVA",awardIcon:"🪐",artifactKey:"NOVA-M-0004",joined:"2024-08-17",story:"Великий внесок у спільну історію команди."},
 {member_id:"NOVA-M-0005",nick:"Comet_Trace",rank:2,rankName:"Зірочка",contributionTotal:150000,contributionCount:3,award:"Перший імпульс",awardIcon:"🌟",artifactKey:"NOVA-M-0005",joined:"2025-09-10",story:"Кожен шлях починається з першого кроку."},
 {member_id:"NOVA-M-0006",nick:"Solaris_N",rank:5,rankName:"Метеор",contributionTotal:680000,contributionCount:17,award:"Пульсар підтримки",awardIcon:"🔆",artifactKey:"NOVA-M-0006",joined:"2025-01-29",story:"Тривала та регулярна участь у житті NOVA."}
];
window.NOVA_NEXT_DEMO_BY_ID = Object.fromEntries(window.NOVA_NEXT_DEMO_MEMBERS.map(m=>[m.member_id,m]));