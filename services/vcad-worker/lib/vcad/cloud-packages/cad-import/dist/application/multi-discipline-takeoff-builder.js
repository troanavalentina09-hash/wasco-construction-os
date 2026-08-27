import { VCAD_DISCIPLINE_PRODUCT_FAMILIES, } from "../../../construction-model/dist/index.js";
import { DrawingDisciplineClassifier, } from "./drawing-discipline-classifier.js";
import { TakeoffSpatialScopeBuilder, isTakeoffReferenceEntity, } from "./takeoff-spatial-scope.js";
const LINEAR_RULES = [
    // SANITARE
    {
        discipline: "sanitary",
        code: "SAN-PL",
        label: "Conductă pluvială",
        category: "Canalizare",
        kind: "rainwater-pipe",
        mode: "linear",
        patterns: [/(?:PLUVIAL|RAINWATER|STORMWATER|APE?\s+PLUV)/i],
    },
    { discipline: "sanitary", code: "SAN-CT", label: "Conductă canalizare balcoane", category: "Canalizare", kind: "rainwater-pipe", mode: "linear", patterns: [/(?:CANALIZ.*BALCOAN|BALCOAN.*CANALIZ)/i] },
    { discipline: "sanitary", code: "SAN-CMX", label: "Conductă canalizare menajeră pompată", category: "Canalizare", kind: "drainage-pipe", mode: "linear", patterns: [/(?:MENAJER.*POMPAT|POMPAT.*MENAJER)/i] },
    { discipline: "sanitary", code: "SAN-CTX", label: "Conductă canalizare cu hidrocarburi pompată", category: "Canalizare", kind: "drainage-pipe", mode: "linear", patterns: [/(?:HIDROCARBURI.*POMPAT|POMPAT.*HIDROCARBURI)/i] },
    { discipline: "sanitary", code: "SAN-CPH", label: "Conductă canalizare cu hidrocarburi", category: "Canalizare", kind: "drainage-pipe", mode: "linear", patterns: [/(?:CANALIZ.*HIDROCARBURI|HIDROCARBURI.*CANALIZ)/i] },
    { discipline: "sanitary", code: "SAN-CPX", label: "Conductă canalizare pluvială pompată", category: "Canalizare", kind: "rainwater-pipe", mode: "linear", patterns: [/(?:PLUVIAL.*POMPAT|POMPAT.*PLUVIAL)/i] },
    {
        discipline: "sanitary",
        code: "SAN-CM",
        label: "Conductă canalizare menajeră",
        category: "Canalizare",
        kind: "drainage-pipe",
        mode: "linear",
        patterns: [/(?:CANALIZ|MENAJER|WASTE|SEWER|SOIL\s+PIPE|DRAINAGE)/i],
        exclude: [/(?:CONDENS|DREN\s+CONDENS|BUCATAR|BUCĂTAR|VENTILARE|AERISIRE)/i],
    },
    {
        discipline: "sanitary",
        code: "SAN-CB",
        label: "Conductă canalizare bucătării",
        category: "Canalizare",
        kind: "drainage-pipe",
        mode: "linear",
        patterns: [/(?:CANALIZ|SCURG|WASTE).*(?:BUCATAR|BUCĂTAR)|(?:BUCATAR|BUCĂTAR).*(?:CANALIZ|SCURG|WASTE)/i],
    },
    {
        discipline: "sanitary",
        code: "SAN-VM",
        label: "Conductă ventilare canalizare menajeră",
        category: "Canalizare",
        kind: "vent-pipe",
        mode: "linear",
        patterns: [/(?:VENTILARE|AERISIRE).*(?:CANAL|MENAJ|VENT)|(?:CANAL|MENAJ).*(?:VENTILARE|AERISIRE)/i],
    },
    {
        discipline: "sanitary",
        code: "SAN-CD",
        label: "Conductă drenaj condens",
        category: "Canalizare",
        kind: "condensate-drain",
        mode: "linear",
        patterns: [/(?:CONDENS|DREN\s+CONDENS|CONDENSATE)/i],
    },
    {
        discipline: "sanitary",
        code: "SAN-RAC",
        label: "Conductă recirculare ACM",
        category: "Alimentare apă",
        kind: "pipe",
        mode: "linear",
        patterns: [/(?:RECIRCUL|\bRAC\b|\bHWR\b|DHW\s+RETURN)/i],
    },
    {
        discipline: "sanitary",
        code: "SAN-AC",
        label: "Conductă apă caldă",
        category: "Alimentare apă",
        kind: "pipe",
        mode: "linear",
        patterns: [/(?:APA[ _-]*CALD|APĂ[ _-]*CALD|\bACM\b|HOT[ _-]*WATER|\bDHW\b)/i],
    },
    {
        discipline: "sanitary",
        code: "SAN-AR",
        label: "Conductă apă rece",
        category: "Alimentare apă",
        kind: "pipe",
        mode: "linear",
        patterns: [/(?:APA[ _-]*RECE|APĂ[ _-]*RECE|COLD[ _-]*WATER|\bAR\b)/i],
        exclude: [/(?:AER|AIR|ARMAT|ARHIT)/i],
    },
    {
        discipline: "sanitary",
        code: "SAN-PIPE",
        label: "Traseu instalații sanitare",
        category: "Conducte",
        kind: "pipe",
        mode: "linear",
        patterns: [/(?:SANITAR|PLUMBING|WATER[ _-]*SUPPLY|INST[._ -]*SAN)/i],
    },
    // TERMICE
    {
        discipline: "thermal",
        code: "TH-IPAT",
        label: "Țeavă încălzire în pardoseală",
        category: "Încălzire radiantă",
        kind: "radiant-pipe",
        mode: "linear",
        patterns: [/(?:PARDOSEAL|INCALZIRE[ _-]*PARDO|ÎNCĂLZIRE[ _-]*PARDO|\bUFH\b|RADIANT[ _-]*FLOOR)/i],
    },
    {
        discipline: "thermal",
        code: "TH-RET",
        label: "Conductă încălzire retur",
        category: "Distribuție agent termic",
        kind: "pipe",
        mode: "linear",
        patterns: [/(?:\bRETUR\b|HEATING[ _-]*RETURN|AGENT[ _-]*TERMIC.*RET)/i],
    },
    {
        discipline: "thermal",
        code: "TH-TUR",
        label: "Conductă încălzire tur",
        category: "Distribuție agent termic",
        kind: "pipe",
        mode: "linear",
        patterns: [/(?:\bTUR\b|HEATING[ _-]*SUPPLY|AGENT[ _-]*TERMIC.*TUR)/i],
    },
    {
        discipline: "thermal",
        code: "TH-PIPE",
        label: "Traseu instalații termice",
        category: "Distribuție agent termic",
        kind: "pipe",
        mode: "linear",
        patterns: [/(?:TERMIC|THERMAL|HEATING|INCALZ|ÎNCĂLZ|HIDRONIC|HYDRONIC)/i],
        exclude: [/(?:HVAC|VENTIL|DUCT|AER|AIR)/i],
    },
    // ELECTRICE
    {
        discipline: "electrical",
        code: "EL-PE",
        label: "Traseu împământare / echipotențial",
        category: "Împământare",
        kind: "earthing",
        mode: "linear",
        patterns: [/(?:IMPAMANT|ÎMPĂMÂNT|EARTH|GROUNDING|ECHIPOT|PLATBAND)/i],
    },
    {
        discipline: "electrical",
        code: "EL-JG",
        label: "Jgheab / tavă de cablu",
        category: "Căi de cablu",
        kind: "cable-tray",
        mode: "linear",
        patterns: [/(?:JGHEAB|(?:^|[ _-])JGH(?:[ _-]|$)|TAVA[ _-]*CAB|TAVĂ[ _-]*CAB|CABLE[ _-]*TRAY|CABLOFIL|PAT[ _-]*CAB)/i],
    },
    {
        discipline: "electrical",
        code: "EL-TUB",
        label: "Tub de protecție cabluri",
        category: "Căi de cablu",
        kind: "conduit",
        mode: "linear",
        patterns: [/(?:COPEX|CONDUIT|TUB[ _-]*(?:ELECTR|PROTECTIE|PROTECȚIE)|PVC[ _-]*ELECTR)/i],
    },
    {
        discipline: "electrical",
        code: "EL-CAB",
        label: "Cablu / traseu electric",
        category: "Cabluri și conductoare",
        kind: "cable",
        mode: "linear",
        patterns: [/(?:ELECTR|CABLU|CABLE|ILUMINAT|PRIZE|CURENT|FORTA|FORȚA|N2XH|NHXH|CYY|NYY)/i],
        exclude: [/(?:CABLE[ _-]*TRAY|CABLOFIL|JGHEAB|(?:^|[ _-])JGH(?:[ _-]|$))/i],
    },
    // STINGERE INCENDIU
    {
        discipline: "fire",
        code: "FIR-SPK-PIPE",
        label: "Conductă sprinkler",
        category: "Sprinklere",
        kind: "sprinkler-pipe",
        mode: "linear",
        patterns: [/(?:SPRINK|\bSPK\b|FIRE[ _-]*SPRINK)/i],
    },
    {
        discipline: "fire",
        code: "FIR-HI-PIPE",
        label: "Conductă hidranți",
        category: "Hidranți",
        kind: "hydrant-pipe",
        mode: "linear",
        patterns: [/(?:HIDRANT|HYDRANT|FIRE[ _-]*HOSE|(?:^|[ _-])HI(?:[ _-]|$))/i],
    },
    {
        discipline: "fire",
        code: "FIR-PIPE",
        label: "Conductă stingere incendiu",
        category: "Rețea stingere",
        kind: "fire-pipe",
        mode: "linear",
        patterns: [/(?:STINGERE|FIRE[ _-]*PROTECTION|FIRE[ _-]*PIPE|\bPSI\b)/i],
        exclude: [/(?:IDSAI|DETECT|ALARMA|ALARM)/i],
    },
    // COMPARTIMENTĂRI
    {
        discipline: "partition",
        code: "PART-W111",
        label: "Perete compartimentare W111",
        category: "Pereți de compartimentare",
        kind: "partition-wall",
        mode: "linear",
        patterns: [/\bW111(?:\.RO)?\b/i],
    },
    {
        discipline: "partition",
        code: "PART-W112",
        label: "Perete compartimentare W112",
        category: "Pereți de compartimentare",
        kind: "partition-wall",
        mode: "linear",
        patterns: [/\bW112(?:\.RO)?\b/i],
    },
    {
        discipline: "partition",
        code: "PART-W113",
        label: "Perete compartimentare W113",
        category: "Pereți de compartimentare",
        kind: "partition-wall",
        mode: "linear",
        patterns: [/\bW113(?:\.RO)?\b/i],
    },
    {
        discipline: "partition",
        code: "PART-W115",
        label: "Perete compartimentare W115",
        category: "Pereți de compartimentare",
        kind: "partition-wall",
        mode: "linear",
        patterns: [/\bW115(?:\.RO)?\b/i],
    },
    {
        discipline: "partition",
        code: "PART-W116",
        label: "Perete instalații W116",
        category: "Pereți de compartimentare",
        kind: "partition-wall",
        mode: "linear",
        patterns: [/\bW116(?:\.RO)?\b/i],
    },
    {
        discipline: "partition",
        code: "PART-WALL",
        label: "Perete de compartimentare uscată",
        category: "Pereți de compartimentare",
        kind: "partition-wall",
        mode: "linear",
        patterns: [/(?:RIGIPS|GIPSCARTON|GIPS[ _-]*CARTON|COMPARTIMENT|DRYWALL|PARTITION|PERETI[ _-]*NOI|PEREȚI[ _-]*NOI)/i],
    },
];
const POINT_RULES = [
    // sanitare
    { discipline: "sanitary", code: "SAN-SSP", label: "Sifon de pardoseală", category: "Obiecte și receptori", kind: "floor-drain", mode: "point", patterns: [/(?:SIFON[ _-]*PARDO|FLOOR[ _-]*DRAIN|RECEPTOR[ _-]*PARDO)/i] },
    { discipline: "sanitary", code: "SAN-WC", label: "Rezervor closet / WC", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:^WC\d*$|\bVAS[ _-]*WC\b|\bWC\b|TOILET)/i], exclude: [/(?:CW|WALL|WATER[ _-]*CLOSET[ _-]*LINE)/i] },
    { discipline: "sanitary", code: "SAN-LV", label: "Lavoar", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:^L\d*$|LAVOAR|LAVABO|WASHBASIN)/i] },
    { discipline: "sanitary", code: "SAN-CDUS", label: "Cadă de duș", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:^CD\d*$|CADA[ _-]*DE[ _-]*DUS|CADĂ[ _-]*DE[ _-]*DUȘ)/i] },
    { discipline: "sanitary", code: "SAN-SPAL", label: "Spălător", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:^S\d*$|SPALATOR|SPĂLĂTOR)/i] },
    { discipline: "sanitary", code: "SAN-CADA", label: "Cadă de baie", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:^CB\d*$|CADA[ _-]*DE[ _-]*BAIE|CADĂ[ _-]*DE[ _-]*BAIE)/i] },
    { discipline: "sanitary", code: "SAN-MSV", label: "Mașină de spălat vase", category: "Echipamente sanitare", kind: "sanitary-appliance", mode: "point", patterns: [/(?:^MSV\d*$|MASINA[ _-]*DE[ _-]*SPALAT[ _-]*VASE|MAȘINĂ[ _-]*DE[ _-]*SPĂLAT[ _-]*VASE)/i] },
    { discipline: "sanitary", code: "SAN-MSR", label: "Mașină de spălat rufe", category: "Echipamente sanitare", kind: "sanitary-appliance", mode: "point", patterns: [/(?:^MSR\d*$|MASINA[ _-]*DE[ _-]*SPALAT[ _-]*RUFE|MAȘINĂ[ _-]*DE[ _-]*SPĂLAT[ _-]*RUFE)/i] },
    { discipline: "sanitary", code: "SAN-REC-BAL", label: "Receptor de terasă pentru balcoane", category: "Obiecte și receptori", kind: "rainwater-receptor", mode: "point", patterns: [/(?:^REC\d*$|RECEPTOR[ _-]*DE[ _-]*TERASA[ _-]*PENTRU[ _-]*BALCOANE)/i] },
    { discipline: "sanitary", code: "SAN-UR", label: "Pisoar", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:PISOAR|URINAL)/i] },
    { discipline: "sanitary", code: "SAN-CH", label: "Chiuvetă", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:CHIUVET|SINK)/i] },
    { discipline: "sanitary", code: "SAN-DUS", label: "Duș / rigolă", category: "Obiecte sanitare", kind: "sanitary-fixture", mode: "point", patterns: [/(?:\bDUS\b|\bDUȘ\b|SHOWER|RIGOL[ĂA])/i] },
    { discipline: "sanitary", code: "SAN-RB", label: "Robinet / vană sanitară", category: "Armături", kind: "valve", mode: "point", patterns: [/(?:ROBINET|VAN[ĂA]|VALVE|CLAPETA[ _-]*SENS)/i], exclude: [/(?:RADIATOR|TERMIC|HEATING)/i] },
    { discipline: "sanitary", code: "SAN-ELB", label: "Cot conductă sanitară", category: "Fitinguri", kind: "sanitary-elbow", mode: "point", patterns: [/(?:\bCOT\b|ELBOW)[ _-]*(?:SAN|APA|APĂ|CANAL|PVC|PP|PEHD|PPR)?/i] },
    { discipline: "sanitary", code: "SAN-TEE", label: "Teu conductă sanitară", category: "Fitinguri", kind: "sanitary-tee", mode: "point", patterns: [/(?:\bTEU\b|\bTEE\b|T[ _-]*PIECE)[ _-]*(?:SAN|APA|APĂ|CANAL|PVC|PP|PEHD|PPR)?/i] },
    { discipline: "sanitary", code: "SAN-Y", label: "Ramificație Y conductă sanitară", category: "Fitinguri", kind: "sanitary-wye", mode: "point", patterns: [/(?:RAMIFICATIE[ _-]*Y|RAMIFICAȚIE[ _-]*Y|\bY[ _-]*(?:PIECE|BRANCH|45)\b|\bWYE\b)/i] },
    { discipline: "sanitary", code: "SAN-RED", label: "Reducție conductă sanitară", category: "Fitinguri", kind: "sanitary-reducer", mode: "point", patterns: [/(?:REDUCT(?:IE|OR)|REDUCȚIE|REDUCER)[ _-]*(?:SAN|APA|APĂ|CANAL|PVC|PP|PEHD|PPR)?/i] },
    { discipline: "sanitary", code: "SAN-CROSS", label: "Cruce conductă sanitară", category: "Fitinguri", kind: "sanitary-cross", mode: "point", patterns: [/(?:CRUCE|CROSS|4[ _-]*WAY)[ _-]*(?:SAN|APA|APĂ|CANAL)?/i] },
    { discipline: "sanitary", code: "SAN-CPL", label: "Mufă / cuplaj sanitar", category: "Fitinguri", kind: "sanitary-coupling", mode: "point", patterns: [/(?:MUFA|MUFĂ|CUPLAJ|COUPLING)[ _-]*(?:SAN|APA|APĂ|CANAL|PVC|PP|PEHD|PPR)?/i] },
    { discipline: "sanitary", code: "SAN-CO", label: "Piesă de curățire / cleanout", category: "Canalizare", kind: "cleanout", mode: "point", patterns: [/(?:PIESA[ _-]*CURATIRE|PIESĂ[ _-]*CURĂȚIRE|CLEANOUT|REVIZIE[ _-]*CANAL)/i] },
    { discipline: "sanitary", code: "SAN-PMP", label: "Pompă sanitară / evacuare", category: "Echipamente", kind: "sanitary-pump", mode: "point", patterns: [/(?:POMPA|POMPĂ)[ _-]*(?:SANITAR|APE[ _-]*UZATE|MENAJER|DRENAJ|EVACUARE|PLUVIAL)/i] },
    { discipline: "sanitary", code: "SAN-BST", label: "Grup de pompare / ridicare presiune", category: "Echipamente", kind: "booster-set", mode: "point", patterns: [/(?:GRUP[ _-]*(?:POMPARE|HIDROFOR)|BOOSTER[ _-]*SET|HIDROFOR)/i] },
    { discipline: "sanitary", code: "SAN-WM", label: "Contor de apă", category: "Măsură și control", kind: "water-meter", mode: "point", patterns: [/(?:CONTOR[ _-]*(?:APA|APĂ)|WATER[ _-]*METER)/i] },
    { discipline: "sanitary", code: "SAN-PRV", label: "Reductor de presiune", category: "Armături", kind: "pressure-reducing-valve", mode: "point", patterns: [/(?:REDUCTOR[ _-]*PRESIUNE|PRESSURE[ _-]*REDUCING[ _-]*VALVE|\bPRV\b)/i] },
    { discipline: "sanitary", code: "SAN-BFP", label: "Dispozitiv antirefulare", category: "Armături", kind: "backflow-preventer", mode: "point", patterns: [/(?:ANTIRETUR|ANTI[ _-]*REFULARE|BACKFLOW[ _-]*PREVENTER|DISCONNECTOR)/i] },
    { discipline: "sanitary", code: "SAN-FLT", label: "Filtru sanitar", category: "Armături", kind: "filter", mode: "point", patterns: [/(?:FILTRU[ _-]*(?:Y|APA|APĂ)|Y[ _-]*STRAINER|STRAINER)/i] },
    { discipline: "sanitary", code: "SAN-GREASE", label: "Separator de grăsimi", category: "Echipamente", kind: "grease-separator", mode: "point", patterns: [/(?:SEPARATOR[ _-]*(?:GRASIMI|GRĂSIMI)|GREASE[ _-]*SEPARATOR|GREASE[ _-]*TRAP)/i] },
    { discipline: "sanitary", code: "SAN-OIL", label: "Separator de hidrocarburi", category: "Echipamente", kind: "oil-separator", mode: "point", patterns: [/(?:SEPARATOR[ _-]*(?:HIDROCARBURI|ULEI)|OIL[ _-]*SEPARATOR)/i] },
    { discipline: "sanitary", code: "SAN-TANK", label: "Rezervor apă", category: "Echipamente", kind: "water-tank", mode: "point", patterns: [/(?:REZERVOR[ _-]*(?:APA|APĂ|MENAJER)|WATER[ _-]*TANK)/i] },
    // termice
    { discipline: "thermal", code: "TH-PC", label: "Pompă de căldură", category: "Echipamente", kind: "heat-pump", mode: "point", patterns: [/(?:POMPA[ _-]*DE[ _-]*CALDURA|POMPĂ[ _-]*DE[ _-]*CĂLDURĂ|HEAT[ _-]*PUMP)/i] },
    { discipline: "thermal", code: "TH-PMP", label: "Pompă de circulație", category: "Echipamente", kind: "pump", mode: "point", patterns: [/(?:POMPA[ _-]*CIRCUL|POMPĂ[ _-]*CIRCUL|CIRCULATOR|MAGNA3)/i] },
    { discipline: "thermal", code: "TH-DIST", label: "Distribuitor-colector", category: "Distribuție agent termic", kind: "manifold", mode: "point", patterns: [/(?:DISTRIBUITOR|COLECTOR|MANIFOLD|VARIO[ _-]*S)/i] },
    { discipline: "thermal", code: "TH-RAD", label: "Radiator", category: "Emitere căldură", kind: "radiator", mode: "point", patterns: [/(?:RADIATOR|CALORIFER)/i] },
    { discipline: "thermal", code: "TH-CT", label: "Cazan / centrală termică", category: "Echipamente", kind: "boiler", mode: "point", patterns: [/(?:CAZAN|CENTRALA[ _-]*TERM|CENTRALĂ[ _-]*TERM|BOILER)/i] },
    { discipline: "thermal", code: "TH-VE", label: "Vas de expansiune", category: "Echipamente", kind: "expansion-vessel", mode: "point", patterns: [/(?:VAS[ _-]*EXPANSIUNE|EXPANSION[ _-]*VESSEL)/i] },
    { discipline: "thermal", code: "TH-RB", label: "Robinet / vană termică", category: "Armături", kind: "valve", mode: "point", patterns: [/(?:RA-DV|ROBINET[ _-]*RADIATOR|VAN[ĂA][ _-]*ECHILIBR|VALVA[ _-]*TERMO|THERMOSTATIC[ _-]*VALVE)/i] },
    { discipline: "thermal", code: "TH-ELB", label: "Cot conductă termică", category: "Fitinguri", kind: "thermal-elbow", mode: "point", patterns: [/(?:\bCOT\b|ELBOW)[ _-]*(?:TERMIC|HEAT|TUR|RETUR|PPR|PEX|OTEL|OȚEL)?/i] },
    { discipline: "thermal", code: "TH-TEE", label: "Teu conductă termică", category: "Fitinguri", kind: "thermal-tee", mode: "point", patterns: [/(?:\bTEU\b|\bTEE\b|T[ _-]*PIECE)[ _-]*(?:TERMIC|HEAT|TUR|RETUR|PPR|PEX|OTEL|OȚEL)?/i] },
    { discipline: "thermal", code: "TH-Y", label: "Ramificație Y 45° conductă termică", category: "Fitinguri", kind: "thermal-wye", mode: "point", patterns: [/(?:RAMIFICATIE[ _-]*Y|RAMIFICAȚIE[ _-]*Y|\bY[ _-]*(?:PIECE|BRANCH|45)\b|\bWYE\b)[ _-]*(?:TERMIC|HEAT|TUR|RETUR)?/i] },
    { discipline: "thermal", code: "TH-RED", label: "Reducție conductă termică", category: "Fitinguri", kind: "thermal-reducer", mode: "point", patterns: [/(?:REDUCT(?:IE|OR)|REDUCȚIE|REDUCER)[ _-]*(?:TERMIC|HEAT|TUR|RETUR)?/i] },
    { discipline: "thermal", code: "TH-CROSS", label: "Cruce conductă termică", category: "Fitinguri", kind: "thermal-cross", mode: "point", patterns: [/(?:CRUCE|CROSS|4[ _-]*WAY)[ _-]*(?:TERMIC|HEAT)?/i] },
    { discipline: "thermal", code: "TH-HX", label: "Schimbător de căldură", category: "Echipamente", kind: "heat-exchanger", mode: "point", patterns: [/(?:SCHIMBATOR[ _-]*CALDURA|SCHIMBĂTOR[ _-]*CĂLDURĂ|HEAT[ _-]*EXCHANGER|PLATE[ _-]*HX)/i] },
    { discipline: "thermal", code: "TH-HSEP", label: "Separator hidraulic", category: "Echipamente", kind: "hydraulic-separator", mode: "point", patterns: [/(?:SEPARATOR[ _-]*HIDRAULIC|LOW[ _-]*LOSS[ _-]*HEADER|HYDRAULIC[ _-]*SEPARATOR)/i] },
    { discipline: "thermal", code: "TH-BUF", label: "Puffer / rezervor tampon", category: "Echipamente", kind: "buffer-tank", mode: "point", patterns: [/(?:PUFFER|REZERVOR[ _-]*TAMPON|BUFFER[ _-]*TANK)/i] },
    { discipline: "thermal", code: "TH-DIRT", label: "Separator de impurități", category: "Armături", kind: "dirt-separator", mode: "point", patterns: [/(?:SEPARATOR[ _-]*(?:IMPURITATI|IMPURITĂȚI|NAMOL|NĂMOL)|DIRT[ _-]*SEPARATOR|MAGNETIC[ _-]*FILTER)/i] },
    { discipline: "thermal", code: "TH-AIR", label: "Separator de aer", category: "Armături", kind: "air-separator", mode: "point", patterns: [/(?:SEPARATOR[ _-]*AER|AIR[ _-]*SEPARATOR)/i] },
    { discipline: "thermal", code: "TH-AAV", label: "Aerisitor automat", category: "Armături", kind: "automatic-air-vent", mode: "point", patterns: [/(?:AERISITOR[ _-]*AUTOMAT|AUTOMATIC[ _-]*AIR[ _-]*VENT)/i] },
    { discipline: "thermal", code: "TH-SV", label: "Supapă de siguranță", category: "Armături", kind: "safety-valve", mode: "point", patterns: [/(?:SUPAPA[ _-]*SIGURANTA|SUPAPĂ[ _-]*SIGURANȚĂ|SAFETY[ _-]*VALVE)/i] },
    { discipline: "thermal", code: "TH-CV", label: "Clapetă de sens termică", category: "Armături", kind: "check-valve", mode: "point", patterns: [/(?:CLAPETA[ _-]*SENS|CLAPETĂ[ _-]*SENS|CHECK[ _-]*VALVE|NON[ _-]*RETURN)/i] },
    { discipline: "thermal", code: "TH-3WV", label: "Vană cu 3 căi", category: "Armături", kind: "three-way-valve", mode: "point", patterns: [/(?:VAN[ĂA][ _-]*(?:3|TREI)[ _-]*CAI|3[ _-]*WAY[ _-]*VALVE)/i] },
    { discipline: "thermal", code: "TH-HM", label: "Contor de energie termică", category: "Măsură și control", kind: "heat-meter", mode: "point", patterns: [/(?:CONTOR[ _-]*(?:ENERGIE[ _-]*)?TERMICA|CONTOR[ _-]*CĂLDURĂ|HEAT[ _-]*METER)/i] },
    // electrice
    { discipline: "electrical", code: "EL-TE", label: "Tablou electric", category: "Distribuție electrică", kind: "panel", mode: "point", patterns: [/(?:TABLOU[ _-]*ELECTR|DISTRIBUTION[ _-]*BOARD|PANELBOARD|PRISMASET|\bT[DEG]?\d{1,3}\b)/i] },
    { discipline: "electrical", code: "EL-RCD", label: "Protecție diferențială RCD/RCCB", category: "Protecții", kind: "rcd", mode: "point", patterns: [/(?:\bRCD\b|\bRCCB\b|DIFERENTIAL|DIFERENȚIAL|ACTI9[ _-]*IID|\bIID\b)/i] },
    { discipline: "electrical", code: "EL-MCB", label: "Întreruptor automat MCB", category: "Protecții", kind: "mcb", mode: "point", patterns: [/(?:\bMCB\b|SIGURANT[ĂA][ _-]*AUTOMAT|ACTI9[ _-]*IC60|\bIC60\b)/i] },
    { discipline: "electrical", code: "EL-PR", label: "Priză", category: "Aparataj de câmp", kind: "socket", mode: "point", patterns: [/(?:\bPRIZ[ĂA]\b|SOCKET|RECEPTACLE)/i] },
    { discipline: "electrical", code: "EL-INTR", label: "Întrerupător / buton", category: "Aparataj de câmp", kind: "switch", mode: "point", patterns: [/(?:INTRERUPATOR|ÎNTRERUPĂTOR|COMUTATOR|\bBUTON\b|SWITCH)/i], exclude: [/(?:AUTOMAT|MCB|RCD|RCCB)/i] },
    { discipline: "electrical", code: "EL-CI", label: "Corp de iluminat", category: "Iluminat", kind: "luminaire", mode: "point", patterns: [/(?:CORP[ _-]*ILUMINAT|LUMINAIR|LIGHTING[ _-]*FIXTURE|PLAFONIER|APLICA|APLICĂ)/i] },
    { discipline: "electrical", code: "EL-DOZA", label: "Doză / cutie de derivație", category: "Conectică", kind: "junction-box", mode: "point", patterns: [/(?:\bDOZ[ĂA]\b|JUNCTION[ _-]*BOX|CUTIE[ _-]*DERIV)/i] },
    // stingere incendiu
    { discipline: "fire", code: "FIR-SPK-UP", label: "Sprinkler upright / cap sus", category: "Sprinklere", kind: "sprinkler-head", mode: "point", patterns: [/(?:SPRINK.*(?:UPRIGHT|CAP[ _-]*SUS)|UPRIGHT.*SPRINK|\bSPK[ _-]*(?:UP|U)\b)/i] },
    { discipline: "fire", code: "FIR-SPK-PEND", label: "Sprinkler pendent", category: "Sprinklere", kind: "sprinkler-head", mode: "point", patterns: [/(?:SPRINK.*(?:PENDENT|PENDANT|CAP[ _-]*JOS)|(?:PENDENT|PENDANT).*SPRINK|\bSPK[ _-]*(?:PEND|P)\b)/i] },
    { discipline: "fire", code: "FIR-SPK-SW", label: "Sprinkler sidewall", category: "Sprinklere", kind: "sprinkler-head", mode: "point", patterns: [/(?:SPRINK.*SIDE[ _-]*WALL|SIDE[ _-]*WALL.*SPRINK|\bSPK[ _-]*SW\b)/i] },
    { discipline: "fire", code: "FIR-HE", label: "Hidrant exterior", category: "Hidranți", kind: "outdoor-hydrant", mode: "point", patterns: [/(?:HIDRANT[ _-]*EXTERIOR|OUTDOOR[ _-]*HYDRANT|YARD[ _-]*HYDRANT|(?:^|[ _-])HE(?:[ _-]|$))/i] },
    { discipline: "fire", code: "FIR-MAN", label: "Distribuitor / colector hidranți", category: "Hidranți", kind: "fire-manifold", mode: "point", patterns: [/(?:DISTRIBUITOR|COLECTOR|MANIFOLD)[ _-]*(?:HIDRANT|HIDRANȚ|INCENDIU|FIRE)/i] },
    { discipline: "fire", code: "FIR-CV", label: "Clapetă de sens incendiu", category: "Armături", kind: "check-valve", mode: "point", patterns: [/(?:\bCLAPET[ĂA]?\b(?:[ _-]*(?:DE[ _-]*)?SENS)?|CHECK[ _-]*VALVE|NON[ _-]*RETURN|\bNRV\b)/i] },
    { discipline: "fire", code: "FIR-SV", label: "Electrovană incendiu", category: "Armături", kind: "solenoid-valve", mode: "point", patterns: [/(?:ELECTROVAN[ĂA]|SOLENOID[ _-]*VALVE)/i] },
    { discipline: "fire", code: "FIR-FM", label: "Debitmetru incendiu", category: "Monitorizare", kind: "flow-meter", mode: "point", patterns: [/(?:DEBITMETRU|FLOW[ _-]*METER|FLOWMETER)/i] },
    { discipline: "fire", code: "FIR-PG", label: "Manometru incendiu", category: "Monitorizare", kind: "pressure-gauge", mode: "point", patterns: [/(?:MANOMETRU|PRESSURE[ _-]*GAUGE)/i] },
    { discipline: "fire", code: "FIR-AV", label: "Vană de alarmă / post control", category: "Post control", kind: "alarm-valve", mode: "point", patterns: [/(?:ALARM[ _-]*VALVE|VANA[ _-]*ALARMA|VANĂ[ _-]*ALARMĂ|POST[ _-]*CONTROL)/i] },
    { discipline: "fire", code: "FIR-FS", label: "Flow switch", category: "Monitorizare", kind: "flow-switch", mode: "point", patterns: [/(?:FLOW[ _-]*SWITCH|FLOWSWITCH|WATERFLOW|DETECTOR[ _-]*CURGERE)/i] },
    { discipline: "fire", code: "FIR-TD", label: "Test & drain", category: "Post control", kind: "test-drain", mode: "point", patterns: [/(?:TEST[ _-]*(?:&|AND)?[ _-]*DRAIN|INCERCARE[ _-]*GOLIRE|ÎNCERCARE[ _-]*GOLIRE)/i] },
    { discipline: "fire", code: "FIR-JKY", label: "Pompă jockey", category: "Grup pompare", kind: "jockey-pump", mode: "point", patterns: [/(?:JOCKEY|POMPA[ _-]*MENTINERE|POMPĂ[ _-]*MENȚINERE)/i] },
    { discipline: "fire", code: "FIR-PMP", label: "Pompă incendiu", category: "Grup pompare", kind: "fire-pump", mode: "point", patterns: [/(?:POMPA[ _-]*(?:INCENDIU|PSI|HIDRANT)|POMPĂ[ _-]*(?:INCENDIU|HIDRANT)|POMPARE[ _-]*HIDRANT|FIRE[ _-]*PUMP)/i] },
    { discipline: "fire", code: "FIR-TANK", label: "Rezervor apă incendiu", category: "Rezervă de apă", kind: "fire-water-tank", mode: "point", patterns: [/(?:REZERVOR[ _-]*(?:INCENDIU|PSI)|REZERVA[ _-]*(?:DE[ _-]*APA|INCENDIU)|FIRE[ _-]*WATER[ _-]*TANK)/i] },
    { discipline: "fire", code: "FIR-FDC", label: "Racord pompieri", category: "Racord pompieri", kind: "fire-department-connection", mode: "point", patterns: [/(?:\bFDC\b|SIAMESE|RACORD[ _-]*POMPIER|FIRE[ _-]*DEPARTMENT[ _-]*CONNECTION)/i] },
    { discipline: "fire", code: "FIR-VLV", label: "Vană / robinet incendiu", category: "Armături", kind: "fire-valve", mode: "point", patterns: [/(?:BUTTERFLY[ _-]*VALVE|BALL[ _-]*VALVE|GATE[ _-]*VALVE|OS&Y|VANA[ _-]*(?:INCENDIU|SPK|HIDR|SECTORIZARE)|VANĂ[ _-]*(?:INCENDIU|SPK|HIDR|SECTORIZARE)|ROBINET[ _-]*(?:SIGIL|GOLIRE|SF|SECTORIZARE))/i] },
    { discipline: "fire", code: "FIR-ELB", label: "Cot conductă incendiu", category: "Fitinguri", kind: "fire-elbow", mode: "point", patterns: [/(?:\bCOT\b|ELBOW)[ _-]*(?:SPK|SPRINK|HIDR|FIRE|PSI)?/i] },
    { discipline: "fire", code: "FIR-TEE", label: "Teu conductă incendiu", category: "Fitinguri", kind: "fire-tee", mode: "point", patterns: [/(?:\bTEU\b|\bTEE\b|T[ _-]*PIECE)[ _-]*(?:SPK|SPRINK|HIDR|FIRE|PSI)?/i] },
    { discipline: "fire", code: "FIR-Y", label: "Ramificație Y 45° conductă incendiu", category: "Fitinguri", kind: "fire-wye", mode: "point", patterns: [/(?:RAMIFICATIE[ _-]*Y|RAMIFICAȚIE[ _-]*Y|\bY[ _-]*(?:PIECE|BRANCH|45)\b|\bWYE\b)[ _-]*(?:SPK|SPRINK|HIDR|FIRE|PSI)?/i] },
    { discipline: "fire", code: "FIR-RED", label: "Reducție conductă incendiu", category: "Fitinguri", kind: "fire-reducer", mode: "point", patterns: [/(?:REDUCT(?:IE|OR)|REDUCȚIE|REDUCER)[ _-]*(?:SPK|SPRINK|HIDR|FIRE|PSI)?/i] },
    { discipline: "fire", code: "FIR-CROSS", label: "Cruce conductă incendiu", category: "Fitinguri", kind: "fire-cross", mode: "point", patterns: [/(?:CRUCE|CROSS|4[ _-]*WAY)[ _-]*(?:SPK|SPRINK|HIDR|FIRE|PSI)?/i] },
    { discipline: "fire", code: "FIR-CPL", label: "Mufă / cuplaj conductă incendiu", category: "Fitinguri", kind: "fire-coupling", mode: "point", patterns: [/(?:MUFA|MUFĂ|CUPLAJ|COUPLING|VICTAULIC[ _-]*(?:COUPLING|CUPLAJ))/i] },
    { discipline: "fire", code: "FIR-FLG", label: "Flanșă conductă incendiu", category: "Fitinguri", kind: "fire-flange", mode: "point", patterns: [/(?:FLANSA|FLANȘĂ|FLANGE)/i] },
    { discipline: "fire", code: "FIR-SUP", label: "Suport / bridă conductă incendiu", category: "Suporturi", kind: "fire-pipe-support", mode: "point", patterns: [/(?:SUPORT[ _-]*(?:TEAVA|ȚEAVĂ|CONDUCT|SPK|HIDR|FIRE)|PIPE[ _-]*SUPPORT|HANGER|BRIDA[ _-]*(?:FIXARE|TEAVA|CONDUCT)|BRIDĂ[ _-]*(?:FIXARE|ȚEAVĂ|CONDUCT))/i] },
    { discipline: "fire", code: "FIR-SPK", label: "Sprinkler", category: "Sprinklere", kind: "sprinkler-head", mode: "point", patterns: [/(?:SPRINKLER|(?:^|[^A-Z0-9])SPK(?:[A-Z0-9@]{0,2})?(?:$|[^A-Z0-9]))/i] },
    { discipline: "fire", code: "FIR-HI", label: "Hidrant interior", category: "Hidranți", kind: "indoor-hydrant", mode: "point", patterns: [/(?:\bHIDRANT\b(?![ _-]*EXTERIOR)|HYDRANT[ _-]*CABINET|FIRE[ _-]*HOSE[ _-]*REEL|(?:^|[ _-])HI(?:[ _-]|$))/i] },
    // compartimentări - elemente explicite, nu liniile peretelui
    { discipline: "partition", code: "PART-CW", label: "Profil montant CW", category: "Profile", kind: "metal-profile", mode: "point", patterns: [/(?:\bCW[ _-]?(?:50|75|100|125|150)\b|PROFIL[ _-]*CW)/i] },
    { discipline: "partition", code: "PART-UW", label: "Profil ghidaj UW", category: "Profile", kind: "metal-profile", mode: "point", patterns: [/(?:\bUW[ _-]?(?:50|75|100|125|150)\b|PROFIL[ _-]*UW)/i] },
    { discipline: "partition", code: "PART-PL", label: "Placă gips-carton", category: "Plăci", kind: "board", mode: "point", patterns: [/(?:GIPSCARTON|GIPS[ _-]*CARTON|GKBI|GKF|FIREBOARD|DIAMANT)/i] },
    { discipline: "partition", code: "PART-IZ", label: "Izolație în perete", category: "Izolații", kind: "insulation", mode: "point", patterns: [/(?:VATA[ _-]*MINERAL|VATĂ[ _-]*MINERAL|MINERAL[ _-]*WOOL|IZOLATIE|IZOLAȚIE)/i] },
];
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const catalogAliasPattern = (value) => {
    const normalized = value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
    if (normalized.length < 4)
        return undefined;
    const tokenized = normalized
        .split(/[\s_\-/]+/)
        .filter(Boolean)
        .map(escapeRegex)
        .join("[ _\\-/]*");
    if (!tokenized)
        return undefined;
    return new RegExp(`(?:^|[^A-Z0-9])${tokenized}(?:$|[^A-Z0-9])`, "i");
};
const EXPLICIT_LINEAR_CODES = new Set(LINEAR_RULES.map((rule) => rule.code));
const CATALOG_LINEAR_RULES = VCAD_DISCIPLINE_PRODUCT_FAMILIES
    .filter((family) => family.discipline !== "hvac" &&
    family.detectableFromCad &&
    family.quantityUnit === "m" &&
    !EXPLICIT_LINEAR_CODES.has(family.code))
    .map((family) => ({
    discipline: family.discipline,
    code: family.code,
    label: family.name,
    category: family.category,
    kind: family.kind,
    mode: "linear",
    patterns: [
        catalogAliasPattern(family.code),
        ...family.aliases.map(catalogAliasPattern),
    ].filter((pattern) => Boolean(pattern)),
}))
    .filter((rule) => rule.patterns.length > 0);
// Familiile catalogului sunt mai specifice decât fallback-urile generice.
const ALL_LINEAR_RULES = [...CATALOG_LINEAR_RULES, ...LINEAR_RULES];
const EXPLICIT_POINT_CODES = new Set(POINT_RULES.map((rule) => rule.code));
const CATALOG_POINT_RULES = VCAD_DISCIPLINE_PRODUCT_FAMILIES
    .filter((family) => family.discipline !== "hvac" &&
    family.detectableFromCad &&
    (family.quantityUnit === "buc" || family.quantityUnit === "set") &&
    !EXPLICIT_POINT_CODES.has(family.code))
    .map((family) => ({
    discipline: family.discipline,
    code: family.code,
    label: family.name,
    category: family.category,
    kind: family.kind,
    mode: "point",
    patterns: [
        catalogAliasPattern(family.code),
        ...family.aliases.map(catalogAliasPattern),
    ].filter((pattern) => Boolean(pattern)),
}))
    .filter((rule) => rule.patterns.length > 0);
// Familiile extinse, mai specifice, au prioritate față de regulile generice
// (ex. AIR ADMITTANCE VALVE trebuie să fie SAN-AAV, nu SAN-RB generic).
const ALL_POINT_RULES = [...CATALOG_POINT_RULES, ...POINT_RULES];
const CATALOG_FAMILY_BY_CODE = new Map(VCAD_DISCIPLINE_PRODUCT_FAMILIES.map((family) => [family.code, family]));
const STRONG_LAYER_BY_DISCIPLINE = {
    sanitary: /(?:SANITAR|PLUMB|CANALIZ|MENAJER|PLUVIAL|APA[ _-]*(?:RECE|CALD)|APĂ[ _-]*(?:RECE|CALD)|DHW|WATER[ _-]*SUPPLY)/i,
    thermal: /(?:TERMIC|HEATING|INCALZ|ÎNCĂLZ|PARDOSEAL|UFH|AGENT[ _-]*TERMIC|RADIATOR)/i,
    electrical: /(?:ELECTR|ILUMINAT|PRIZE|CABL|CABLE|CURENT|FORTA|FORȚA|IMPAMANT|ÎMPĂMÂNT|JGHEAB|(?:^|[ _-])JGH(?:[ _-]|$)|CABLOFIL|DATA|CCTV|IDSAI|FIRE[ _-]*ALARM|CONTROL[ _-]*ACCES|INTERFON|BUSBAR|UPS|GENERATOR|TABLOU)/i,
    partition: /(?:RIGIPS|GIPSCARTON|GIPS[ _-]*CARTON|COMPARTIMENT|DRYWALL|PARTITION|PERETI[ _-]*NOI|PEREȚI[ _-]*NOI|PLAFON|CEILING|PROFILE?[ _-]*(?:CW|UW|UA|CD|UD)|\bW11[12356]\b|\bD112\b|\bW6[12]\b)/i,
    fire: /(?:STINGERE|SPRINK|\bSPK\b|HIDRANT|HIDR|HYDRANT|FIRE[ _-]*PROTECTION|FIRE[ _-]*PIPE|\bPSI\b|(?:^|[ _-])ISI(?:[ _-]|$))/i,
};
const compact = (value) => value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const entitySearchText = (entity) => {
    const blockPath = Array.isArray(entity.metadata.blockPath)
        ? entity.metadata.blockPath
            .map((item) => {
            if (!item || typeof item !== "object")
                return "";
            const record = item;
            return typeof record.name === "string" ? record.name : "";
        })
            .join(" ")
        : "";
    return compact([
        entity.layer,
        typeof entity.metadata.text === "string" ? entity.metadata.text : "",
        typeof entity.metadata.blockName === "string" ? entity.metadata.blockName : "",
        typeof entity.metadata.parentBlockName === "string" ? entity.metadata.parentBlockName : "",
        typeof entity.metadata.lineType === "string" ? entity.metadata.lineType : "",
        typeof entity.metadata.linetype === "string" ? entity.metadata.linetype : "",
        typeof entity.metadata.lineTypeName === "string" ? entity.metadata.lineTypeName : "",
        typeof entity.metadata.lineTypePatternText === "string" ? entity.metadata.lineTypePatternText : "",
        typeof entity.metadata.lineTypeDescription === "string" ? entity.metadata.lineTypeDescription : "",
        blockPath,
    ].join(" "));
};
const entityLineType = (entity) => compact([
    typeof entity.metadata.lineType === "string" ? entity.metadata.lineType : "",
    typeof entity.metadata.linetype === "string" ? entity.metadata.linetype : "",
    typeof entity.metadata.lineTypeName === "string" ? entity.metadata.lineTypeName : "",
    typeof entity.metadata.lineTypePatternText === "string" ? entity.metadata.lineTypePatternText : "",
    typeof entity.metadata.lineTypeDescription === "string" ? entity.metadata.lineTypeDescription : "",
].join(" "));
const normalizeLegendCode = (value) => compact(value)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
const codeAppearsAsToken = (value, code) => {
    if (!value || !code)
        return false;
    const normalizedValue = compact(value).toUpperCase();
    const normalizedCode = normalizeLegendCode(code);
    if (!normalizedCode)
        return false;
    const escaped = normalizedCode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`, "i").test(normalizedValue);
};
const sanitaryRuleFromLegend = (entry) => {
    const description = compact(entry.description);
    const search = description.toUpperCase();
    /*
     * Legenda este folosită numai pentru trasee sanitare explicite. Nu transformăm
     * orice cod scurt din legendă într-o conductă, deoarece aceeași planșă poate
     * conține simboluri pentru obiecte sanitare, armături și note generale.
     */
    if (!/(?:CONDUCT|TEAVA|ȚEAV|PIPE|CANALIZ|VENTILARE|PLUVIAL|APA\b|APĂ\b)/i.test(description)) {
        return undefined;
    }
    const pick = (code) => ALL_LINEAR_RULES.find((candidate) => candidate.discipline === "sanitary" && candidate.code === code);
    const explicitLegendCode = normalizeLegendCode(entry.code ?? "");
    const explicitRuleCode = {
        CM: "SAN-CM",
        CB: "SAN-CB",
        VM: "SAN-VM",
        CD: "SAN-CD",
        CP: "SAN-PL",
        CMX: "SAN-CMX",
        CTX: "SAN-CTX",
        CPH: "SAN-CPH",
        CT: "SAN-CT",
        CPX: "SAN-CPX",
    }[explicitLegendCode];
    if (explicitRuleCode) {
        const explicitRule = pick(explicitRuleCode);
        if (explicitRule)
            return { ...explicitRule, label: description || explicitRule.label };
    }
    let base;
    if (/(?:PLUVIAL|RAINWATER|STORMWATER)/i.test(search))
        base = pick("SAN-PL");
    else if (/CONDENS/i.test(search))
        base = pick("SAN-CD");
    else if (/(?:VENTILARE|AERISIRE)/i.test(search) && /(?:CANAL|MENAJ|VENT)/i.test(search))
        base = pick("SAN-VM");
    else if (/(?:BUCATAR|BUCĂTAR)/i.test(search) && /(?:CANALIZ|SCURG|WASTE)/i.test(search))
        base = pick("SAN-CB");
    else if (/(?:CANALIZ|MENAJER|WASTE|SEWER|DRAIN)/i.test(search))
        base = pick("SAN-CM");
    else if (/(?:RECIRCUL|RAC\b|DHW\s+RETURN)/i.test(search))
        base = pick("SAN-RAC");
    else if (/(?:APA\s+CALD|ACM\b|HOT\s+WATER|DHW\b)/i.test(search))
        base = pick("SAN-AC");
    else if (/(?:APA\s+RECE|COLD\s+WATER)/i.test(search))
        base = pick("SAN-AR");
    else
        base = pick("SAN-PIPE");
    if (!base)
        return undefined;
    return {
        ...base,
        /* Păstrăm codul de familie existent; codul real CM/CB/VM/CD rămâne parametru. */
        label: description || base.label,
    };
};
const canonicalSanitaryLegendCode = (description) => {
    const value = compact(description).toUpperCase();
    // Specific branches first because their descriptions may also contain "canalizare".
    if (/PLUVIAL/i.test(value) && /POMPAT/i.test(value))
        return "CPX";
    if (/HIDROCARBURI/i.test(value) && /POMPAT/i.test(value))
        return "CTX";
    if (/HIDROCARBURI/i.test(value))
        return "CPH";
    if (/MENAJER/i.test(value) && /POMPAT/i.test(value))
        return "CMX";
    if (/BALCOAN/i.test(value) && /CANALIZ/i.test(value))
        return "CT";
    if (/PLUVIAL/i.test(value) && /CANALIZ/i.test(value))
        return "CP";
    if (/(?:VENTILARE|AERISIRE).*(?:CANAL|MENAJ)|(?:CANAL|MENAJ).*(?:VENTILARE|AERISIRE)/i.test(value))
        return "VM";
    if (/CONDENS/i.test(value) && /(?:CONDUCT|TEAVA|ȚEAV|CANALIZ|DREN)/i.test(value))
        return "CD";
    if (/BUCATAR|BUCĂTAR/i.test(value) && /(?:CONDUCT|TEAVA|ȚEAV|CANALIZ|SCURG)/i.test(value))
        return "CB";
    if (/(?:MENAJER|APA\s+UZAT|APĂ\s+UZAT|WASTE|SEWER)/i.test(value) && /(?:CONDUCT|TEAVA|ȚEAV|CANALIZ|SCURG)/i.test(value))
        return "CM";
    return undefined;
};
const syntheticSanitaryLegendEntry = (code, description, sourceEntityId, position, confidence = 0.84) => ({
    id: `PLAN-LEGEND:SAN-AUTO:${code}:${sourceEntityId}`,
    code,
    category: "general",
    description,
    rawTexts: [code, description],
    sourceEntityIds: [sourceEntityId],
    position,
    equipmentType: "unknown",
    technicalData: { tag: code },
    attributes: {},
    confidence,
});
const buildSanitaryLegendRoutes = (entries, textCandidates = [], routeEntities = []) => {
    const routes = [];
    const seen = new Set();
    const add = (entry, preferredCode, replaceExisting = false) => {
        const code = normalizeLegendCode(preferredCode ?? entry.code ?? "");
        if (!code || code.length < 2 || code.length > 12)
            return;
        const rule = sanitaryRuleFromLegend(entry);
        if (!rule)
            return;
        if (seen.has(code)) {
            if (!replaceExisting)
                return;
            const index = routes.findIndex((route) => route.code === code);
            if (index >= 0)
                routes[index] = { code, description: compact(entry.description), entry, rule };
            return;
        }
        seen.add(code);
        routes.push({ code, description: compact(entry.description), entry, rule });
    };
    // 1. Explicit code/description pairs from the normal legend extractor.
    for (const entry of entries)
        add(entry);
    // 2. Real plans sometimes preserve only the legend description as TEXT; the route code
    // itself is drawn by a complex linetype sample. Recover the well-defined CM/CB/VM/CD
    // mapping from that description and keep the source entity as provenance.
    for (const entry of entries) {
        if (entry.code)
            continue;
        const code = canonicalSanitaryLegendCode(entry.description);
        if (code)
            add({ ...entry, code }, code);
    }
    // 3. Pair complex-linetype samples from the expanded sanitary legend block with
    // the nearest short legend description.  This is deterministic on real AutoCAD
    // exports and avoids accidentally treating a multi-line NOTE as the route name.
    const referenceSamples = routeEntities
        .map((entity) => ({ entity, code: directSanitaryRouteCode(entity) }))
        .filter((item) => Boolean(item.code) && isTakeoffReferenceEntity(item.entity));
    for (const sample of referenceSamples) {
        const sampleParent = typeof sample.entity.metadata.parentBlockName === "string"
            ? sample.entity.metadata.parentBlockName
            : "";
        const samplePosition = entityPosition(sample.entity);
        let best;
        for (const candidate of textCandidates) {
            if (!isTakeoffReferenceEntity(candidate.entity))
                continue;
            const candidateParent = typeof candidate.entity.metadata.parentBlockName === "string"
                ? candidate.entity.metadata.parentBlockName
                : "";
            if (sampleParent && candidateParent && sampleParent !== candidateParent)
                continue;
            const rawText = compact(typeof candidate.entity.metadata.text === "string"
                ? candidate.entity.metadata.text
                : candidate.text);
            if (!rawText || rawText.length > 140 || /\\P|\bNOTE?\b|LEGENDA/i.test(rawText))
                continue;
            if (canonicalSanitaryLegendCode(rawText) !== sample.code)
                continue;
            const dx = candidate.position.x - samplePosition.x;
            const dy = Math.abs(candidate.position.y - samplePosition.y);
            if (dy > 450 || dx < -500 || dx > 3500)
                continue;
            const distance = Math.hypot(dx, candidate.position.y - samplePosition.y);
            if (!best || distance < best.distance)
                best = { candidate, distance, text: rawText };
        }
        if (!best)
            continue;
        const entry = syntheticSanitaryLegendEntry(sample.code, best.text, best.candidate.entity.id, best.candidate.position, 0.96);
        // A short description paired to the actual complex-linetype sample inside
        // the expanded legend is stronger evidence than a generic/preset legend row.
        add(entry, sample.code, true);
    }
    // 4. If the generic legend region detector missed the legend entirely, use only
    // short sanitary descriptions. Long notes with \P line breaks are context, not rows.
    for (const candidate of textCandidates) {
        const rawText = compact(typeof candidate.entity.metadata.text === "string"
            ? candidate.entity.metadata.text
            : candidate.text);
        if (!rawText || rawText.length > 140 || /\\P|\bNOTE?\b|LEGENDA/i.test(rawText))
            continue;
        const code = canonicalSanitaryLegendCode(rawText);
        if (!code || seen.has(code))
            continue;
        const entry = syntheticSanitaryLegendEntry(code, rawText, candidate.entity.id, candidate.position);
        add(entry, code);
    }
    // 5. Preset dictionary for the standard single-line sanitary route codes.
    // The route is NOT assigned merely because the preset exists. findSanitaryLegendMatch()
    // still requires an exact CM/CB/VM/CD token in linetype/layer/nearby text, or a
    // subsequently proven style propagation. Keeping all four routes available is
    // important when the generic legend extractor misses the paper-space legend.
    const knownDescriptions = {
        CM: "Conductă canalizare menajeră",
        CB: "Conductă canalizare bucătării",
        VM: "Conductă ventilare canalizare menajeră",
        CD: "Conductă drenaj condens",
        CP: "Conductă canalizare pluvială",
        CMX: "Conductă canalizare menajeră pompată",
        CTX: "Conductă canalizare cu hidrocarburi pompată",
        CPH: "Conductă canalizare cu hidrocarburi",
        CT: "Conductă canalizare balcoane",
        CPX: "Conductă canalizare pluvială pompată",
    };
    for (const [code, description] of Object.entries(knownDescriptions)) {
        if (seen.has(code))
            continue;
        const marker = routeEntities.find((entity) => codeAppearsAsToken(entityLineType(entity), code) ||
            codeAppearsAsToken(compact(entity.layer), code));
        const entry = syntheticSanitaryLegendEntry(code, description, marker?.id ?? `SAN-PRESET:${code}`, marker ? entityPosition(marker) : { x: 1e15, y: 1e15, z: 0 }, marker ? 0.8 : 0.72);
        add(entry, code);
    }
    /* CM trebuie testat după CMX, CP după CPH etc. */
    return routes.sort((first, second) => second.code.length - first.code.length);
};
const fireRuleFromLegend = (entry) => {
    const description = compact(entry.description);
    const search = description.toUpperCase();
    if (!/(?:CONDUCT|TEAVA|ȚEAV|PIPE|RETEA|REȚEA|COLOAN|INEL|SPRINK|HIDRANT|STINGERE)/i.test(description)) {
        return undefined;
    }
    const pick = (code) => ALL_LINEAR_RULES.find((candidate) => candidate.discipline === "fire" && candidate.code === code);
    let base;
    if (/(?:SPRINK|\bSPK\b)/i.test(search))
        base = pick("FIR-SPK-PIPE");
    else if (/(?:HIDRANT|HYDRANT|\bHI\b)/i.test(search))
        base = pick("FIR-HI-PIPE");
    else if (/(?:STINGERE|INCENDIU|FIRE|\bPSI\b)/i.test(search))
        base = pick("FIR-PIPE");
    else
        return undefined;
    if (!base)
        return undefined;
    return { ...base, label: description || base.label };
};
const buildFireLegendRoutes = (entries) => {
    const routes = [];
    const seen = new Set();
    for (const entry of entries) {
        const code = normalizeLegendCode(entry.code ?? "");
        if (!code || code.length < 1 || code.length > 16 || seen.has(code))
            continue;
        const rule = fireRuleFromLegend(entry);
        if (!rule)
            continue;
        seen.add(code);
        routes.push({ code, description: compact(entry.description), entry, rule });
    }
    return routes.sort((first, second) => second.code.length - first.code.length);
};
const entityPosition = (entity) => {
    if (entity.points.length === 0)
        return { x: 0, y: 0, z: 0 };
    const sum = entity.points.reduce((acc, point) => ({
        x: acc.x + point.x,
        y: acc.y + point.y,
        z: (acc.z ?? 0) + (point.z ?? 0),
    }), { x: 0, y: 0, z: 0 });
    return {
        x: sum.x / entity.points.length,
        y: sum.y / entity.points.length,
        z: (sum.z ?? 0) / entity.points.length,
    };
};
const entityLengthMm = (entity) => {
    const autoCadCurveLengthMm = Number(entity.metadata.curveLengthMm);
    if (Number.isFinite(autoCadCurveLengthMm) && autoCadCurveLengthMm >= 0) {
        return autoCadCurveLengthMm;
    }
    let total = 0;
    for (let index = 1; index < entity.points.length; index++) {
        const first = entity.points[index - 1];
        const second = entity.points[index];
        if (!first || !second)
            continue;
        total += Math.hypot(second.x - first.x, second.y - first.y);
    }
    if (entity.type === "polyline" &&
        entity.metadata.closed === true &&
        entity.points.length > 2) {
        const first = entity.points[0];
        const last = entity.points[entity.points.length - 1];
        if (first && last)
            total += Math.hypot(last.x - first.x, last.y - first.y);
    }
    return total;
};
const styleScalar = (value) => {
    if (value === undefined || value === null)
        return undefined;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        const result = compact(String(value)).toUpperCase();
        return result || undefined;
    }
    try {
        const result = JSON.stringify(value);
        return result && result !== "{}" ? result.toUpperCase() : undefined;
    }
    catch {
        return undefined;
    }
};
const sanitaryStyleFingerprint = (entity) => {
    const lineType = entityLineType(entity);
    const layer = compact(entity.layer).toUpperCase();
    /*
     * AutoCAD may encode the visible route colour as TrueColor (DXF 420) while
     * colorIndex remains BYLAYER/BYBLOCK. 2.3.7.3 ignored `trueColor`, so two
     * visually identical sanitary pieces could receive no common style fingerprint
     * and graph propagation stopped at every short CONTINUOUS connector.
     */
    const trueColor = styleScalar(entity.metadata.effectiveTrueColor ??
        entity.metadata.trueColor ??
        entity.metadata.layerTrueColor);
    const rawColorIndex = entity.metadata.effectiveColorIndex ??
        entity.metadata.layerColorIndex ??
        entity.metadata.colorIndex;
    const numericColorIndex = Number(rawColorIndex);
    const colorIndex = Number.isFinite(numericColorIndex) &&
        ![0, 256].includes(Math.abs(Math.trunc(numericColorIndex)))
        ? styleScalar(rawColorIndex)
        : undefined;
    const fallbackColor = styleScalar(entity.metadata.effectiveColor ??
        entity.metadata.layerColor ??
        entity.metadata.color);
    const color = trueColor
        ? `TC:${trueColor}`
        : colorIndex
            ? `ACI:${colorIndex}`
            : fallbackColor
                ? `RAW:${fallbackColor}`
                : undefined;
    const lineweight = styleScalar(entity.metadata.lineweight);
    return {
        ...(layer && layer !== "0" ? { layer } : {}),
        ...(lineType ? { lineType: lineType.toUpperCase() } : {}),
        ...(color ? { color } : {}),
        ...(lineweight ? { lineweight } : {}),
    };
};
const usefulStyleLineType = (value) => {
    if (!value)
        return false;
    const tokens = value.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0)
        return false;
    // entityLineType() can concatenate the same AutoCAD fallback value from
    // lineType + lineTypeName (for example "CONTINUOUS CONTINUOUS"). Treat
    // any sequence made only from generic fallback tokens as non-semantic so a
    // short same-colour connector can inherit CM/CB/VM/CD from its connected
    // sanitary network instead of being rejected as a linetype conflict.
    return !tokens.every((token) => /^(?:CONTINUOUS|BYLAYER|BYBLOCK)$/i.test(token));
};
const sanitaryStyleScore = (entity, style) => {
    const candidate = sanitaryStyleFingerprint(entity);
    const reference = style.fingerprint;
    let score = 0;
    let discriminators = 0;
    if (reference.color && candidate.color && reference.color === candidate.color) {
        score += 5;
        discriminators += 1;
    }
    if (reference.lineType && candidate.lineType && reference.lineType === candidate.lineType) {
        score += usefulStyleLineType(reference.lineType) ? 5 : 1;
        if (usefulStyleLineType(reference.lineType))
            discriminators += 1;
    }
    if (reference.layer && candidate.layer && reference.layer === candidate.layer) {
        score += 3;
        if (/(?:SAN|CANAL|PIPE|PLUMB|MENAJ|VENT|CONDENS)/i.test(reference.layer))
            discriminators += 1;
    }
    if (reference.lineweight && candidate.lineweight && reference.lineweight === candidate.lineweight) {
        score += 1;
    }
    return discriminators > 0 ? score : 0;
};
const buildSanitaryLegendStyles = (routes, allLinearEntities) => {
    const styles = [];
    for (const route of routes) {
        if (route.entry.sourceEntityIds.some((id) => id.startsWith("SAN-PRESET:")))
            continue;
        const position = route.entry.position;
        if (!position)
            continue;
        const candidates = allLinearEntities
            .map((entity) => ({
            entity,
            distance: distancePointToEntity(position, entity),
            length: entityLengthMm(entity),
        }))
            .filter((item) => Number.isFinite(item.distance) &&
            item.distance <= 3000 &&
            item.length >= 40 &&
            item.length <= 8000)
            .sort((a, b) => a.distance - b.distance || a.length - b.length);
        for (const candidate of candidates.slice(0, 8)) {
            const fingerprint = sanitaryStyleFingerprint(candidate.entity);
            const hasDiscriminator = Boolean(fingerprint.color ||
                usefulStyleLineType(fingerprint.lineType) ||
                (fingerprint.layer && /(?:SAN|CANAL|PIPE|PLUMB|MENAJ|VENT|CONDENS)/i.test(fingerprint.layer)));
            if (!hasDiscriminator)
                continue;
            styles.push({
                route,
                sampleEntityId: candidate.entity.id,
                fingerprint,
                confidence: candidate.distance <= 900 ? 0.93 : candidate.distance <= 1800 ? 0.88 : 0.82,
            });
            break;
        }
    }
    return styles;
};
const findSanitaryStyleMatch = (entity, styles) => {
    let best;
    for (const style of styles) {
        if (style.sampleEntityId === entity.id)
            continue;
        const score = sanitaryStyleScore(entity, style);
        if (score < 5)
            continue;
        if (!best || score > best.score || (score === best.score && style.confidence > best.style.confidence)) {
            best = { style, score };
        }
    }
    if (!best)
        return undefined;
    return {
        route: best.style.route,
        source: "legend-style",
        rawValue: `style:${best.style.sampleEntityId}:score=${best.score}`,
    };
};
const ruleMatches = (rule, value) => rule.patterns.some((pattern) => pattern.test(value)) &&
    !(rule.exclude ?? []).some((pattern) => pattern.test(value));
const parseDn = (value) => {
    const match = value.match(/(?:\bDN\s*=?\s*|[Ø⌀]\s*)(\d{2,4})(?:\b|\s*MM)/i);
    if (!match?.[1])
        return undefined;
    const result = Number(match[1]);
    return Number.isFinite(result) ? result : undefined;
};
const parseCable = (value) => {
    const normalized = value.replace(/,/g, ".");
    const size = normalized.match(/\b(\d{1,2})\s*(?:X|G)\s*(\d+(?:\.\d+)?)\s*(?:MM2|MM²)?\b/i);
    const type = normalized.match(/\b(N2XH|NHXH|CYY|NYY|FY|H07V-K|H07Z1-K)\b/i);
    return {
        ...(size?.[1] ? { cores: Number(size[1]) } : {}),
        ...(size?.[2] ? { sectionMm2: Number(size[2]) } : {}),
        ...(type?.[1] ? { cableType: type[1].toUpperCase() } : {}),
    };
};
const parseRectSize = (value) => {
    const match = value.match(/\b(\d{2,4})\s*[xX×]\s*(\d{2,4})\s*(?:MM)?\b/);
    if (!match?.[1] || !match?.[2])
        return {};
    return { widthMm: Number(match[1]), heightMm: Number(match[2]) };
};
const parsePartition = (value) => {
    const result = {};
    const system = value.match(/\bW(111|112|113|115|116)(?:\.RO)?\b/i);
    if (system?.[0])
        result.system = system[0].toUpperCase();
    const fire = value.match(/\b(?:EI|REI)\s*[- ]?(\d{2,3})\b/i);
    if (fire?.[0])
        result.fireRating = fire[0].toUpperCase().replace(/\s+/g, "");
    const height = value.match(/\bH\s*=\s*(\d+(?:[.,]\d+)?)\s*(M|MM)\b/i);
    if (height?.[1]) {
        const raw = Number(height[1].replace(",", "."));
        result.heightMm = height[2]?.toUpperCase() === "M" ? raw * 1000 : raw;
    }
    const thickness = value.match(/\b(?:GROS(?:IME)?|THK|T)\s*=\s*(\d{2,3})\s*MM\b/i);
    if (thickness?.[1])
        result.thicknessMm = Number(thickness[1]);
    const spacing = value.match(/(?:\bPAS(?:[ _-]*MONTANT)?|\bCW\s*@|\bSTUD(?:[ _-]*SPACING)?)\s*[=:]?\s*(\d{3,4})\s*(?:MM)?\b/i);
    if (spacing?.[1])
        result.studSpacingMm = Number(spacing[1]);
    if (/(?:GKBI|H2|HYDRO|MOISTURE[ _-]*RESIST|REZISTENT[ĂA][ _-]*LA[ _-]*UMID|PLACA[ _-]*VERDE|PLACĂ[ _-]*VERDE)/i.test(value)) {
        result.boardType = "H2";
        result.boardTypeSource = "explicit";
    }
    else if (/(?:GKF|FIREBOARD|TYPE[ _-]*F|TYPE[ _-]*DF|PLACA[ _-]*(?:RF|FOC)|PLACĂ[ _-]*(?:RF|FOC))/i.test(value)) {
        result.boardType = "DF";
        result.boardTypeSource = "explicit";
    }
    else if (/(?:DIAMANT|HARD[ _-]*BOARD|IMPACT)/i.test(value)) {
        result.boardType = "DIAMANT";
        result.boardTypeSource = "explicit";
    }
    const boardThickness = value.match(/(?:PLAC[ĂA]|GIPSCARTON|GKBI|GKF|FIREBOARD|DIAMANT)[^\d]{0,20}(\d{1,2}(?:[.,]\d+)?)\s*MM/i);
    if (boardThickness?.[1])
        result.boardThicknessMm = Number(boardThickness[1].replace(",", "."));
    if (/(?:VAT[ĂA][ _-]*MINERAL|MINERAL[ _-]*WOOL|IZOLA[ȚT]IE[ _-]*(?:MINERAL|ACUSTIC)|ROCKWOOL|ISOVER)/i.test(value)) {
        result.insulation = true;
        const insulationThickness = value.match(/(?:VAT[ĂA][ _-]*MINERAL|MINERAL[ _-]*WOOL|ROCKWOOL|ISOVER)[^\d]{0,20}(\d{2,3})\s*MM/i);
        if (insulationThickness?.[1])
            result.insulationThicknessMm = Number(insulationThickness[1]);
    }
    return result;
};
const nearestText = (entity, texts, maxDistanceMm = 900) => {
    const position = entityPosition(entity);
    let best;
    for (const candidate of texts) {
        const distance = Math.hypot(position.x - candidate.position.x, position.y - candidate.position.y);
        if (distance > maxDistanceMm)
            continue;
        if (!best || distance < best.distance)
            best = { ...candidate, distance };
    }
    return best;
};
const distancePointToSegment = (point, start, end) => {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= 1e-9)
        return Math.hypot(point.x - start.x, point.y - start.y);
    const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
    return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
};
const distancePointToEntity = (point, entity) => {
    let best = Number.POSITIVE_INFINITY;
    for (let index = 1; index < entity.points.length; index++) {
        const start = entity.points[index - 1];
        const end = entity.points[index];
        if (!start || !end)
            continue;
        best = Math.min(best, distancePointToSegment(point, start, end));
    }
    return best;
};
const PARTITION_SPEC_TEXT = /(?:\bW11[12356](?:\.RO)?\b|GKBI|GKF|FIREBOARD|DIAMANT|H2|HYDRO|UMID|PLAC[ĂA]|GIPSCARTON|VAT[ĂA][ _-]*MINERAL|MINERAL[ _-]*WOOL|ROCKWOOL|ISOVER|\bCW\s*\d+|\bUW\s*\d+|\bPAS\b|\bEI\s*\d+|\bREI\s*\d+)/i;
const WET_ROOM_TEXT = /(?:\bBAIE\b|GRUP[ _-]*SANITAR|\bG\.?S\.?\b|\bWC\b|\bDUS\b|\bDUȘ\b|SPALATORIE|SPĂLĂTORIE|CAMERA[ _-]*UMED|BUCATARIE|BUCĂTĂRIE|OFICIU|PISCIN|SAUNA|SPA\b)/i;
const nearestPartitionSpecText = (entity, texts, maxDistanceMm = 1800) => {
    let best;
    for (const candidate of texts) {
        if (!PARTITION_SPEC_TEXT.test(candidate.text))
            continue;
        const distance = distancePointToEntity(candidate.position, entity);
        if (!Number.isFinite(distance) || distance > maxDistanceMm)
            continue;
        if (!best || distance < best.distance)
            best = { ...candidate, distance };
    }
    return best;
};
const partitionWetFaces = (entity, texts) => {
    const first = entity.points[0];
    const last = entity.points[entity.points.length - 1];
    if (!first || !last)
        return { wetFaces: 0, evidence: [] };
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    const length = Math.hypot(dx, dy);
    if (length < 1)
        return { wetFaces: 0, evidence: [] };
    let left = false;
    let right = false;
    const evidence = [];
    for (const candidate of texts) {
        if (!WET_ROOM_TEXT.test(candidate.text))
            continue;
        const distance = distancePointToEntity(candidate.position, entity);
        if (!Number.isFinite(distance) || distance > 2500)
            continue;
        const cross = dx * (candidate.position.y - first.y) - dy * (candidate.position.x - first.x);
        if (Math.abs(cross) < length * 30)
            continue;
        if (cross > 0)
            left = true;
        else
            right = true;
        if (evidence.length < 4)
            evidence.push(`wet-room:${candidate.text.slice(0, 80)}`);
    }
    return { wetFaces: (left && right ? 2 : left || right ? 1 : 0), evidence };
};
const entitySegments = (entity) => {
    const segments = [];
    for (let index = 1; index < entity.points.length; index++) {
        const start = entity.points[index - 1];
        const end = entity.points[index];
        if (!start || !end)
            continue;
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        if (length < 100)
            continue;
        segments.push({ start, end, length, ux: dx / length, uy: dy / length });
    }
    return segments;
};
const segmentMidpoint = (segment) => ({
    x: (segment.start.x + segment.end.x) / 2,
    y: (segment.start.y + segment.end.y) / 2,
    z: 0,
});
const nearestSegment = (entity, anchor) => {
    const segments = entitySegments(entity);
    if (segments.length === 0)
        return undefined;
    const target = anchor ?? entityPosition(entity);
    return segments.reduce((best, segment) => distancePointToSegment(target, segment.start, segment.end) <
        distancePointToSegment(target, best.start, best.end)
        ? segment
        : best);
};
const parallelSegmentMetrics = (first, second, maxSeparationMm = 450) => {
    const absoluteDot = Math.abs(first.ux * second.ux + first.uy * second.uy);
    /* cos(3°) ≈ 0.99863. Curved boundaries are sampled, therefore a tiny tolerance is needed. */
    if (absoluteDot < 0.9985)
        return undefined;
    const normalX = -first.uy;
    const normalY = first.ux;
    const secondMid = segmentMidpoint(second);
    const separationMm = Math.abs((secondMid.x - first.start.x) * normalX +
        (secondMid.y - first.start.y) * normalY);
    if (separationMm < 5 || separationMm > maxSeparationMm)
        return undefined;
    const project = (point) => (point.x - first.start.x) * first.ux + (point.y - first.start.y) * first.uy;
    const firstMin = 0;
    const firstMax = first.length;
    const secondA = project(second.start);
    const secondB = project(second.end);
    const secondMin = Math.min(secondA, secondB);
    const secondMax = Math.max(secondA, secondB);
    const overlap = Math.max(0, Math.min(firstMax, secondMax) - Math.max(firstMin, secondMin));
    const overlapRatio = overlap / Math.max(1, Math.min(first.length, second.length));
    if (overlapRatio < 0.62)
        return undefined;
    const lengthRatio = Math.min(first.length, second.length) / Math.max(first.length, second.length);
    if (lengthRatio < 0.55)
        return undefined;
    const orientationScore = Math.max(0, Math.min(1, (absoluteDot - 0.9985) / 0.0015));
    const overlapScore = Math.max(0, Math.min(1, (overlapRatio - 0.62) / 0.38));
    const lengthScore = Math.max(0, Math.min(1, (lengthRatio - 0.55) / 0.45));
    /* Typical fire/sanitary double-line widths are much smaller than the 450 mm hard ceiling. */
    const separationScore = separationMm <= 250
        ? 1
        : Math.max(0.25, 1 - (separationMm - 250) / 250);
    const score = orientationScore * 0.25 +
        overlapScore * 0.35 +
        lengthScore * 0.2 +
        separationScore * 0.2;
    if (score < 0.78)
        return undefined;
    return {
        score,
        separationMm,
        overlapRatio,
        lengthRatio,
        absoluteDot,
    };
};
const sameRouteIdentity = (first, second) => {
    const firstLineType = entityLineType(first);
    const secondLineType = entityLineType(second);
    const genericLineType = /^(?:BYLAYER|BYBLOCK|CONTINUOUS|CONTINUA)$/i;
    const firstMeaningful = firstLineType && !genericLineType.test(firstLineType);
    const secondMeaningful = secondLineType && !genericLineType.test(secondLineType);
    if (firstMeaningful && secondMeaningful) {
        return compact(firstLineType).toUpperCase() === compact(secondLineType).toUpperCase();
    }
    return compact(first.layer).toUpperCase() === compact(second.layer).toUpperCase();
};
const isPairableLinearEntity = (entity) => entity.type === "line" || entity.type === "polyline" || entity.type === "arc";
const rankParallelMates = (entity, anchor, linearEntities) => {
    if (!isPairableLinearEntity(entity))
        return [];
    const target = nearestSegment(entity, anchor);
    if (!target)
        return [];
    const ranked = [];
    for (const other of linearEntities) {
        if (other.id === entity.id || !isPairableLinearEntity(other))
            continue;
        if (!sameRouteIdentity(entity, other))
            continue;
        let bestForEntity;
        for (const segment of entitySegments(other)) {
            const metrics = parallelSegmentMetrics(target, segment);
            if (!metrics)
                continue;
            /*
             * Physical plausibility guard. Two real centre-lines on the same layer can
             * otherwise look exactly like the two boundaries of one drawn-to-scale pipe.
             * When DN is explicit, boundary spacing must be compatible with that DN and
             * conflicting DN/material evidence forbids pairing. With no DN we stay
             * conservative and only auto-pair narrow representations (<= 180 mm).
             */
            const firstSearch = entitySearchText(entity);
            const secondSearch = entitySearchText(other);
            const firstDn = parseNominalSize(firstSearch);
            const secondDn = parseNominalSize(secondSearch);
            if (firstDn !== undefined && secondDn !== undefined && firstDn !== secondDn)
                continue;
            const pairDn = firstDn ?? secondDn;
            if (pairDn !== undefined) {
                const minBoundarySpacing = Math.max(5, pairDn * 0.45);
                const maxBoundarySpacing = Math.min(450, pairDn * 1.65 + 30);
                if (metrics.separationMm < minBoundarySpacing || metrics.separationMm > maxBoundarySpacing)
                    continue;
            }
            else if (metrics.separationMm > 180) {
                continue;
            }
            const firstMaterial = parseMaterial(firstSearch);
            const secondMaterial = parseMaterial(secondSearch);
            if (firstMaterial && secondMaterial && firstMaterial !== secondMaterial)
                continue;
            const candidate = {
                entity: other,
                segment,
                score: metrics.score + (pairDn !== undefined ? 0.025 : 0),
                separationMm: metrics.separationMm,
                overlapRatio: metrics.overlapRatio,
                lengthRatio: metrics.lengthRatio,
            };
            if (!bestForEntity || candidate.score > bestForEntity.score)
                bestForEntity = candidate;
        }
        if (bestForEntity)
            ranked.push(bestForEntity);
    }
    return ranked.sort((a, b) => b.score - a.score ||
        a.separationMm - b.separationMm ||
        a.entity.id.localeCompare(b.entity.id));
};
const unambiguousBestMate = (ranked) => {
    const best = ranked[0];
    if (!best)
        return undefined;
    const second = ranked[1];
    /*
     * In pipe racks two independent centre-lines can be equally plausible mates.
     * Do not collapse geometry when the best pairing is not decisively better.
     */
    if (second) {
        const scoreGap = best.score - second.score;
        const separationGap = Math.abs(best.separationMm - second.separationMm);
        if (scoreGap < 0.075 && separationGap < 120)
            return undefined;
    }
    return best;
};
const findParallelMate = (entity, anchor, linearEntities) => {
    const best = unambiguousBestMate(rankParallelMates(entity, anchor, linearEntities));
    if (!best)
        return undefined;
    /* Mutual-best matching prevents A-B-C racks from being greedily collapsed A-B and B-C. */
    const reciprocal = unambiguousBestMate(rankParallelMates(best.entity, anchor, linearEntities));
    if (!reciprocal || reciprocal.entity.id !== entity.id)
        return undefined;
    return best;
};
const hasParallelMate = (entity, anchor, linearEntities) => Boolean(findParallelMate(entity, anchor, linearEntities));
const findSanitaryLegendMatch = (entity, routes, texts, styles = []) => {
    if (routes.length === 0 || !(entity.type === "line" || entity.type === "polyline" || entity.type === "arc"))
        return undefined;
    // AutoCAD complex linetypes keep codes inside names such as 52CM1510.
    // Resolve that explicit code before any style/proximity inference.
    const directCode = directSanitaryRouteCode(entity);
    if (directCode) {
        const directRoute = routes.find((route) => route.code === directCode);
        if (directRoute) {
            return { route: directRoute, source: "linetype", rawValue: entityLineType(entity) || directCode };
        }
    }
    const lineType = entityLineType(entity);
    for (const route of routes) {
        if (codeAppearsAsToken(lineType, route.code)) {
            return { route, source: "linetype", rawValue: lineType };
        }
    }
    const layer = compact(entity.layer);
    for (const route of routes) {
        if (codeAppearsAsToken(layer, route.code)) {
            return { route, source: "layer", rawValue: layer };
        }
    }
    let best;
    for (const candidate of texts) {
        const rawText = compact(typeof candidate.entity.metadata.text === "string"
            ? candidate.entity.metadata.text
            : candidate.text);
        const exactCode = normalizeLegendCode(rawText);
        const route = routes.find((item) => item.code === exactCode);
        if (!route)
            continue;
        const distance = distancePointToEntity(candidate.position, entity);
        if (distance > 450)
            continue;
        if (!best || distance < best.distance) {
            best = { route, text: rawText, position: candidate.position, distance };
        }
    }
    if (best) {
        return {
            route: best.route,
            source: "nearby-text",
            anchor: best.position,
            rawValue: best.text,
        };
    }
    return findSanitaryStyleMatch(entity, styles);
};
const findFireLegendMatch = (entity, routes, texts) => {
    if (routes.length === 0 || !(entity.type === "line" || entity.type === "polyline" || entity.type === "arc")) {
        return undefined;
    }
    const lineType = entityLineType(entity);
    for (const route of routes) {
        if (codeAppearsAsToken(lineType, route.code)) {
            return { route, source: "linetype", rawValue: lineType };
        }
    }
    const layer = compact(entity.layer);
    for (const route of routes) {
        if (codeAppearsAsToken(layer, route.code)) {
            return { route, source: "layer", rawValue: layer };
        }
    }
    let best;
    for (const candidate of texts) {
        const rawText = compact(typeof candidate.entity.metadata.text === "string"
            ? candidate.entity.metadata.text
            : candidate.text);
        const exactCode = normalizeLegendCode(rawText);
        const route = routes.find((item) => item.code === exactCode);
        if (!route)
            continue;
        const distance = distancePointToEntity(candidate.position, entity);
        if (distance > 550)
            continue;
        if (!best || distance < best.distance) {
            best = { route, text: rawText, position: candidate.position, distance };
        }
    }
    return best
        ? {
            route: best.route,
            source: "nearby-text",
            anchor: best.position,
            rawValue: best.text,
        }
        : undefined;
};
const firePipeRuleFromText = (value) => {
    const pick = (code) => ALL_LINEAR_RULES.find((candidate) => candidate.discipline === "fire" && candidate.code === code);
    if (/SPRINK|(?:^|[^A-Z0-9])SPK(?:[A-Z0-9@]{0,2})?(?:$|[^A-Z0-9])/i.test(value))
        return pick("FIR-SPK-PIPE");
    if (/HIDRANT|HIDR|HYDRANT|(?:^|[ _-])HI(?:[ _-]|$)/i.test(value))
        return pick("FIR-HI-PIPE");
    return undefined;
};
const findNearbyFireNetworkHint = (entity, texts) => {
    let best;
    for (const candidate of texts) {
        const rawText = compact(typeof candidate.entity.metadata.text === "string"
            ? candidate.entity.metadata.text
            : candidate.text);
        const rule = firePipeRuleFromText(rawText);
        if (!rule)
            continue;
        const distance = distancePointToEntity(candidate.position, entity);
        if (distance > 450)
            continue;
        if (!best || distance < best.distance)
            best = { rule, entity: candidate.entity, text: rawText, distance };
    }
    return best
        ? { rule: best.rule, source: "nearby-text", text: best.text, entity: best.entity }
        : undefined;
};
const parseMaterial = (value) => {
    const normalized = compact(value).toUpperCase();
    const patterns = [
        [/\bPE\s*-?\s*XA\b/, "PE-Xa"],
        [/\bPE\s*-?\s*HD\b|\bHDPE\b/, "PE-HD"],
        [/\bPPR\b|\bPP\s*-?\s*R\b/, "PP-R"],
        [/\bMULTISTRAT\b|\bMLCP\b/, "multistrat"],
        [/\bCUPRU\b|\bCOPPER\b/, "cupru"],
        [/\bOTEL\b|\bSTEEL\b|\bOL\s*-?\s*DN\b/, "otel"],
        [/\bPVC(?=\b|\d)/, "PVC"],
        [/\bPP(?=\b|\d)/, "PP"],
    ];
    for (const [pattern, material] of patterns) {
        if (pattern.test(normalized))
            return material;
    }
    return undefined;
};
const parseNominalSize = (value) => {
    const dn = parseDn(value);
    if (dn !== undefined)
        return dn;
    const normalized = compact(value);
    const match = normalized.match(/\b(?:PE\s*-?\s*XA|PEX|PPR|PP\s*-?\s*R)\s*-?\s*(\d{2,3})(?:\b|X)/i);
    if (!match?.[1])
        return undefined;
    const result = Number(match[1]);
    return Number.isFinite(result) ? result : undefined;
};
const SANITARY_PIPE_SIZES = new Set([
    16, 20, 25, 32, 40, 50, 63, 75, 90, 100, 110, 125, 140, 160, 200, 250, 315, 400,
]);
const parseEndpointNominalSize = (value) => {
    const explicit = parseDn(value);
    if (explicit !== undefined)
        return explicit;
    const normalized = compact(value).replace(/,/g, ".");
    const materialSize = normalized.match(/\b(?:PVC(?:\s*-?\s*(?:U|KG))?|PP|HDPE|PEHD|PE\s*-?\s*HD|PPR|PP\s*-?\s*R)\s*(?:DN|D|[Ø⌀])?\s*[-:=/]?\s*(\d{2,3})\b/i);
    if (materialSize?.[1])
        return Number(materialSize[1]);
    const reverseMaterialSize = normalized.match(/\b(\d{2,3})\s*(?:MM)?\s*[-:=/]?\s*(?:PVC(?:\s*-?\s*(?:U|KG))?|PP|HDPE|PEHD|PE\s*-?\s*HD|PPR|PP\s*-?\s*R)\b/i);
    if (reverseMaterialSize?.[1])
        return Number(reverseMaterialSize[1]);
    /*
     * În bulina de capăt apar frecvent și identificatori precum B24/110.
     * Acceptăm numai valori care arată ca dimensiuni standard de țeavă; astfel
     * 24 nu devine DN24, iar 110 este selectat corect.
     */
    const numbers = [...normalized.matchAll(/\b(\d{2,3})\b/g)]
        .map((match) => Number(match[1]))
        .filter((number) => SANITARY_PIPE_SIZES.has(number));
    return numbers.length > 0 ? numbers[numbers.length - 1] : undefined;
};
const circleLikeCenter = (entity) => {
    const rawCenter = entity.metadata.circleCenter;
    if (rawCenter && typeof rawCenter === "object") {
        const record = rawCenter;
        const x = Number(record.x ?? record.X);
        const y = Number(record.y ?? record.Y);
        const z = Number(record.z ?? record.Z ?? 0);
        if (Number.isFinite(x) && Number.isFinite(y))
            return { x, y, z: Number.isFinite(z) ? z : 0 };
    }
    // Native DWG importer historically sampled CIRCLE as a closed polyline. When no
    // explicit center is present, estimate it from the sampled boundary bounding box.
    if (entity.metadata.originalCircle === true && entity.points.length >= 4) {
        const xs = entity.points.map((point) => point.x);
        const ys = entity.points.map((point) => point.y);
        return {
            x: (Math.min(...xs) + Math.max(...xs)) / 2,
            y: (Math.min(...ys) + Math.max(...ys)) / 2,
            z: entity.points[0]?.z ?? 0,
        };
    }
    return entityPosition(entity);
};
const findEndpointPipeSpec = (entity, circles, texts) => {
    const first = entity.points[0];
    const last = entity.points[entity.points.length - 1];
    if (!first || !last)
        return undefined;
    let best;
    for (const circle of circles) {
        const center = circleLikeCenter(circle);
        const distance = Math.min(Math.hypot(center.x - first.x, center.y - first.y), Math.hypot(center.x - last.x, center.y - last.y));
        if (distance > 550)
            continue;
        if (!best || distance < best.distance)
            best = { circle, distance };
    }
    if (!best)
        return undefined;
    const center = circleLikeCenter(best.circle);
    const rawRadius = best.circle.metadata.radius;
    const radius = typeof rawRadius === "number" && Number.isFinite(rawRadius) ? Math.abs(rawRadius) : 120;
    const maxTextDistance = Math.min(750, Math.max(260, radius * 3));
    const nearbyTexts = texts
        .map((candidate) => ({
        ...candidate,
        distance: Math.hypot(candidate.position.x - center.x, candidate.position.y - center.y),
    }))
        .filter((candidate) => candidate.distance <= maxTextDistance)
        .sort((firstCandidate, secondCandidate) => firstCandidate.distance - secondCandidate.distance)
        .slice(0, 6)
        .map((candidate) => candidate.text);
    const text = compact(`${entitySearchText(best.circle)} ${nearbyTexts.join(" ")}`);
    const DN = parseEndpointNominalSize(text);
    const material = parseMaterial(text);
    if (DN === undefined && !material)
        return undefined;
    return {
        circle: best.circle,
        text,
        ...(DN !== undefined ? { DN } : {}),
        ...(material ? { material } : {}),
    };
};
const STANDARD_SANITARY_ROUTE_CODES = new Set(["CM", "CB", "VM", "CD", "CP", "CMX", "CTX", "CPH", "CT", "CPX"]);
const sanitaryRuleForRouteCode = (code, fallback) => {
    const mappedCode = {
        CM: "SAN-CM",
        CB: "SAN-CB",
        VM: "SAN-VM",
        CD: "SAN-CD",
        CP: "SAN-PL",
        CT: "SAN-CT",
        CMX: "SAN-CMX",
        CTX: "SAN-CTX",
        CPH: "SAN-CPH",
        CPX: "SAN-CPX",
    }[code];
    if (!mappedCode)
        return fallback;
    return ALL_LINEAR_RULES.find((candidate) => candidate.code === mappedCode) ?? fallback;
};
const sanitaryRouteDescription = (code) => ({
    CM: "Conductă canalizare menajeră",
    CB: "Conductă canalizare bucătării",
    VM: "Conductă ventilare canalizare menajeră",
    CD: "Conductă drenaj condens",
    CP: "Conductă canalizare pluvială",
    CT: "Conductă canalizare balcoane",
    CMX: "Conductă canalizare menajeră pompată",
    CTX: "Conductă canalizare cu hidrocarburi pompată",
    CPH: "Conductă canalizare cu hidrocarburi",
    CPX: "Conductă canalizare pluvială pompată",
}[code] ?? `Traseu sanitar ${code}`);
const sanitaryStyleCompatibility = (seed, candidate) => {
    const first = sanitaryStyleFingerprint(seed);
    const second = sanitaryStyleFingerprint(candidate);
    if (first.color && second.color && first.color !== second.color)
        return 0;
    if (usefulStyleLineType(first.lineType) &&
        usefulStyleLineType(second.lineType) &&
        first.lineType !== second.lineType) {
        return 0;
    }
    let score = 0;
    if (first.color && second.color && first.color === second.color)
        score += 7;
    if (usefulStyleLineType(first.lineType) &&
        usefulStyleLineType(second.lineType) &&
        first.lineType === second.lineType) {
        score += 8;
    }
    if (first.layer && second.layer && first.layer === second.layer) {
        score += /(?:SAN|CANAL|PIPE|PLUMB|MENAJ|VENT|CONDENS|SCURG)/i.test(first.layer) ? 5 : 2;
    }
    if (first.lineweight && second.lineweight && first.lineweight === second.lineweight)
        score += 1;
    /*
     * Color-only matching is accepted only on a connected network, and therefore
     * can be used safely for the real plans where CM/CB/VM/CD are distinguished
     * graphically. Generic grey architectural geometry will not be connected to
     * the colored sanitary seed and will not pass this stage.
     */
    return score;
};
const sanitaryConnectionDistance = (first, second) => {
    const firstEndpoints = [
        first.points[0],
        first.points[first.points.length - 1],
    ].filter((point) => Boolean(point));
    const secondEndpoints = [
        second.points[0],
        second.points[second.points.length - 1],
    ].filter((point) => Boolean(point));
    let best = Number.POSITIVE_INFINITY;
    for (const endpoint of firstEndpoints) {
        best = Math.min(best, distancePointToEntity(endpoint, second));
    }
    for (const endpoint of secondEndpoints) {
        best = Math.min(best, distancePointToEntity(endpoint, first));
    }
    return best;
};
const sanitaryRouteCodeFromKnownLayer = (rawLayer) => {
    const layer = compact(rawLayer).toUpperCase();
    if (!layer)
        return undefined;
    // Conventions confirmed in the AutoCAD Data Extraction supplied for the real
    // sanitary drawing.  These layers use ByLayer/Continuous geometry, so a
    // detector that only reads complex linetype names necessarily misses them.
    if (/D52[-_ ]?CMBUC(?:$|[_ -])|COLOANEBUC/.test(layer))
        return "CB";
    if (/D52[-_ ]?CV(?:$|[_ -])|CANAL.*VENT|VENT.*CANAL/.test(layer))
        return "VM";
    if (/D52[-_ ]?CM(?:POMP|POMPA)|CMPOMP/.test(layer))
        return "CMX";
    if (/D52[-_ ]?CM(?:EXT|$|[_ -])/.test(layer) && !/CMBUC|CMPOMP|CM_POMP|CM-POMP/.test(layer))
        return "CM";
    if (/D52[-_ ]?CDS?(?:$|[_ -])|CONDENS/.test(layer))
        return "CD";
    if (/CPH.*POMP|HIDROCARB.*POMP/.test(layer))
        return "CTX";
    if (/CPH|HIDROCARB/.test(layer))
        return "CPH";
    if (/CPPOMP|CPX|PLUV.*POMP/.test(layer))
        return "CPX";
    if (/(?:D52[^A-Z0-9]*CP[_ -]?BALC|D52[^A-Z0-9]*PLUVIAL[_ -]?BALC|D52.*BALC.*PLUV)/.test(layer))
        return "CT";
    if (/D52[-_ ]?CP(?:EXT|COL|$|[_ -])|D52[-_ ]?PLUV/.test(layer))
        return "CP";
    return undefined;
};
const excludedCloudBlockRouteGeometry = (entity) => {
    if (!entity?.metadata || typeof entity.metadata !== "object")
        return false;
    if (entity.metadata.excludeFromRouteTakeoff)
        return true;
    const parentBlockId = typeof entity.metadata.parentBlockId === "string" ? entity.metadata.parentBlockId.trim() : "";
    const xrefName = typeof entity.metadata.xrefName === "string" ? entity.metadata.xrefName.trim() : "";
    if (!parentBlockId || xrefName)
        return false;
    if (entity.metadata.layerInheritedFromInsert === true)
        return true;
    const rawLayer = compact(typeof entity.metadata.rawLayerName === "string"
        ? entity.metadata.rawLayerName
        : typeof entity.metadata.resolvedLayerName === "string"
            ? entity.metadata.resolvedLayerName
            : "").toUpperCase();
    return !rawLayer || rawLayer === "0" || rawLayer === "BYLAYER";
};
const directSanitaryRouteCode = (entity) => {
    if (!(entity.type === "line" || entity.type === "polyline" || entity.type === "arc"))
        return undefined;
    if (excludedCloudBlockRouteGeometry(entity))
        return undefined;
    const bridgeHint = compact(typeof entity.metadata.routeCodeHint === "string" ? entity.metadata.routeCodeHint : "").toUpperCase();
    if (STANDARD_SANITARY_ROUTE_CODES.has(bridgeHint))
        return bridgeHint;
    const patternText = compact(typeof entity.metadata.lineTypePatternText === "string"
        ? entity.metadata.lineTypePatternText
        : "").toUpperCase();
    const layer = compact(entity.layer).toUpperCase();
    const knownLayerCode = sanitaryRouteCodeFromKnownLayer(layer);
    if (knownLayerCode)
        return knownLayerCode;
    const lineTypeName = compact([
        typeof entity.metadata.lineTypeName === "string" ? entity.metadata.lineTypeName : "",
        typeof entity.metadata.lineType === "string" ? entity.metadata.lineType : "",
        typeof entity.metadata.linetype === "string" ? entity.metadata.linetype : "",
    ].join(" ")).toUpperCase();
    for (const code of STANDARD_SANITARY_ROUTE_CODES) {
        if (codeAppearsAsToken(patternText, code) || codeAppearsAsToken(layer, code))
            return code;
        /* AutoCAD complex linetype names such as 52CM1510 / 52CB1510 keep the code
         * embedded between digits, so token-boundary matching alone is insufficient. */
        const embedded = new RegExp(`(?:^|[^A-Z])${code}(?:\\d|[^A-Z]|$)`, "i");
        if (embedded.test(lineTypeName))
            return code;
    }
    return undefined;
};
const sanitaryDirectRouteEntityIds = (entities) => {
    const isReferenceLike = (entity) => {
        const value = compact([
            entity.layer,
            typeof entity.metadata.parentBlockName === "string" ? entity.metadata.parentBlockName : "",
            typeof entity.metadata.blockName === "string" ? entity.metadata.blockName : "",
            Array.isArray(entity.metadata.blockPath) ? entity.metadata.blockPath.join(" ") : "",
        ].join(" ")).toUpperCase();
        return /LEGEND|LEGENDA|(?:^|[_\s-])LEG(?:SAN)?\d*(?:$|[_\s-])|X-LEG|CARTUS|TITLE\s*BLOCK|NOTES|TABEL/.test(value);
    };
    const direct = entities
        .map((entity) => ({ entity, code: directSanitaryRouteCode(entity), length: entityLengthMm(entity) }))
        .filter((item) => Boolean(item.code) && !isReferenceLike(item.entity));
    const accepted = new Set();
    if (direct.length === 0)
        return accepted;
    /*
     * A route code in an AutoCAD complex linetype is strong evidence, but the
     * SAME coded linetypes are used in the legend table. The previous releases
     * accepted every coded line. Five short legend samples were therefore enough
     * to switch the whole drawing into "exact AutoCAD sanitary" mode and the real
     * floor network was discarded. That is exactly the pattern visible in the
     * user's screenshot: a handful of tiny isolated legend strokes instead of
     * the drainage network.
     *
     * Keep route-coded geometry only when it behaves like a network:
     *   - a meaningful stand-alone run (>= 750 mm), or
     *   - a connected component of at least two same-code pieces whose combined
     *     length is meaningful (>= 500 mm).
     * Short connector stubs remain valid when they touch a real same-code run.
     */
    const groups = new Map();
    for (const item of direct) {
        const bucket = groups.get(item.code) ?? [];
        bucket.push(item);
        groups.set(item.code, bucket);
    }
    for (const [, group] of groups) {
        // A route family repeated across the physical plan is authoritative.
        // Keep even short disconnected connector stubs (50-150 mm); these are
        // real pieces around stacks/fixtures and were previously lost from VM.
        // Legend/title-block samples were removed above before this decision.
        if (group.length >= 8) {
            for (const item of group) accepted.add(item.entity.id);
            continue;
        }
        const visited = new Set();
        for (const seed of group) {
            if (visited.has(seed.entity.id))
                continue;
            const component = [];
            const queue = [seed];
            visited.add(seed.entity.id);
            while (queue.length) {
                const current = queue.shift();
                component.push(current);
                for (const candidate of group) {
                    if (visited.has(candidate.entity.id))
                        continue;
                    const distance = sanitaryConnectionDistance(current.entity, candidate.entity);
                    if (Number.isFinite(distance) && distance <= 260) {
                        visited.add(candidate.entity.id);
                        queue.push(candidate);
                    }
                }
            }
            const totalLength = component.reduce((sum, item) => sum + item.length, 0);
            const maxLength = component.reduce((max, item) => Math.max(max, item.length), 0);
            const networkLike = maxLength >= 750 || (component.length >= 2 && totalLength >= 500);
            if (networkLike) {
                for (const item of component)
                    accepted.add(item.entity.id);
            }
        }
    }
    return accepted;
};
const sanitaryEndpointSpatialIndex = (entities, cellSizeMm = 500) => {
    const index = new Map();
    const add = (entity, point) => {
        const key = `${Math.floor(point.x / cellSizeMm)}:${Math.floor(point.y / cellSizeMm)}`;
        const current = index.get(key) ?? [];
        current.push({ entity, point });
        index.set(key, current);
    };
    for (const entity of entities) {
        const first = entity.points[0];
        const last = entity.points[entity.points.length - 1];
        if (first)
            add(entity, first);
        if (last && last !== first)
            add(entity, last);
    }
    return index;
};
const sanitaryPotentialNeighbors = (entity, index, cellSizeMm = 500, toleranceMm = 140) => {
    const ids = new Map();
    const marginCells = Math.max(1, Math.ceil(toleranceMm / cellSizeMm));
    /*
     * Query every grid cell crossed by each source segment. This catches both
     * endpoint-endpoint joins and a branch endpoint that lands in the middle of
     * a main LINE/POLYLINE.
     */
    for (const segment of entitySegments(entity)) {
        const minIx = Math.floor((Math.min(segment.start.x, segment.end.x) - toleranceMm) / cellSizeMm);
        const maxIx = Math.floor((Math.max(segment.start.x, segment.end.x) + toleranceMm) / cellSizeMm);
        const minIy = Math.floor((Math.min(segment.start.y, segment.end.y) - toleranceMm) / cellSizeMm);
        const maxIy = Math.floor((Math.max(segment.start.y, segment.end.y) + toleranceMm) / cellSizeMm);
        const cellCount = (maxIx - minIx + 1) * (maxIy - minIy + 1);
        if (cellCount <= 2500) {
            for (let ix = minIx; ix <= maxIx; ix++) {
                for (let iy = minIy; iy <= maxIy; iy++) {
                    for (const entry of index.get(`${ix}:${iy}`) ?? []) {
                        if (entry.entity.id !== entity.id)
                            ids.set(entry.entity.id, entry.entity);
                    }
                }
            }
        }
        else {
            for (const endpoint of [segment.start, segment.end]) {
                const ix = Math.floor(endpoint.x / cellSizeMm);
                const iy = Math.floor(endpoint.y / cellSizeMm);
                for (let dx = -marginCells; dx <= marginCells; dx++) {
                    for (let dy = -marginCells; dy <= marginCells; dy++) {
                        for (const entry of index.get(`${ix + dx}:${iy + dy}`) ?? []) {
                            if (entry.entity.id !== entity.id)
                                ids.set(entry.entity.id, entry.entity);
                        }
                    }
                }
            }
        }
    }
    return [...ids.values()];
};
const propagateSanitarySingleLineNetworks = (currentCandidates, linearEntities, circles, texts, routes, specOwnership) => {
    const seeds = currentCandidates.filter((candidate) => {
        if (candidate.rule.discipline !== "sanitary")
            return false;
        if (candidate.parameters.representation !== "single-line")
            return false;
        const code = typeof candidate.parameters.legendCode === "string"
            ? candidate.parameters.legendCode.toUpperCase()
            : "";
        return STANDARD_SANITARY_ROUTE_CODES.has(code);
    });
    if (seeds.length === 0)
        return [];
    const eligible = linearEntities.filter((entity) => (entity.type === "line" || entity.type === "polyline") &&
        entity.points.length >= 2 &&
        entityLengthMm(entity) >= 20 &&
        entity.metadata.closed !== true);
    const eligibleById = new Map(eligible.map((entity) => [entity.id, entity]));
    const endpointIndex = sanitaryEndpointSpatialIndex(eligible);
    const assignments = new Map();
    const queue = [];
    for (const seed of seeds) {
        const code = String(seed.parameters.legendCode).toUpperCase();
        const assignment = {
            code,
            seed,
            hops: 0,
            confidence: seed.confidence,
            styleScore: 99,
        };
        const previous = assignments.get(seed.entity.id);
        if (!previous || previous.confidence < assignment.confidence) {
            assignments.set(seed.entity.id, assignment);
            queue.push({ entity: seed.entity, assignment });
        }
    }
    let cursor = 0;
    while (cursor < queue.length) {
        const { entity, assignment } = queue[cursor++];
        if (assignment.hops >= 120)
            continue;
        for (const neighbor of sanitaryPotentialNeighbors(entity, endpointIndex)) {
            if (!eligibleById.has(neighbor.id))
                continue;
            const styleScore = sanitaryStyleCompatibility(assignment.seed.entity, neighbor);
            const seedStyle = sanitaryStyleFingerprint(assignment.seed.entity);
            const neighborStyle = sanitaryStyleFingerprint(neighbor);
            const sameStrongSanitaryLayer = Boolean(seedStyle.layer && neighborStyle.layer &&
                seedStyle.layer === neighborStyle.layer &&
                /(?:SAN|CANAL|PIPE|PLUMB|MENAJ|VENT|CONDENS|SCURG)/i.test(seedStyle.layer));
            if (styleScore < 7 && !(styleScore >= 5 && sameStrongSanitaryLayer))
                continue;
            const connectionDistance = sanitaryConnectionDistance(entity, neighbor);
            if (!Number.isFinite(connectionDistance) || connectionDistance > 220)
                continue;
            /*
             * A line that has a proven parallel mate is a double-line representation;
             * the single-line network propagator must never absorb it.
             */
            if (hasParallelMate(neighbor, undefined, eligible))
                continue;
            const nextConfidence = Number(Math.max(0.74, Math.min(0.93, assignment.seed.confidence - 0.015 * (assignment.hops + 1))).toFixed(2));
            const next = {
                code: assignment.code,
                seed: assignment.seed,
                hops: assignment.hops + 1,
                confidence: nextConfidence,
                styleScore,
            };
            const existing = assignments.get(neighbor.id);
            if (existing) {
                if (existing.code !== next.code) {
                    const margin = Math.abs(existing.confidence - next.confidence);
                    if (margin <= 0.04) {
                        existing.ambiguous = true;
                    }
                    else if (next.confidence > existing.confidence) {
                        assignments.set(neighbor.id, next);
                        queue.push({ entity: neighbor, assignment: next });
                    }
                }
                continue;
            }
            assignments.set(neighbor.id, next);
            queue.push({ entity: neighbor, assignment: next });
        }
    }
    const existingSpecificCandidateIds = new Set(currentCandidates
        .filter((candidate) => {
        const code = typeof candidate.parameters.legendCode === "string"
            ? candidate.parameters.legendCode.toUpperCase()
            : "";
        return candidate.rule.discipline !== "sanitary" || STANDARD_SANITARY_ROUTE_CODES.has(code);
    })
        .map((candidate) => candidate.entity.id));
    const propagated = [];
    for (const [entityId, assignment] of assignments) {
        if (existingSpecificCandidateIds.has(entityId) || assignment.ambiguous)
            continue;
        const entity = eligibleById.get(entityId);
        if (!entity)
            continue;
        const route = routes.find((candidate) => candidate.code === assignment.code);
        const rule = sanitaryRuleForRouteCode(assignment.code, route?.rule ?? assignment.seed.rule);
        if (!rule)
            continue;
        const endpointSpec = findEndpointPipeSpec(entity, circles, texts);
        const nearbySpec = endpointSpec
            ? undefined
            : findNearbySanitaryPipeSpec(entity, texts, assignment.code, linearEntities, specOwnership);
        const resolvedSpec = endpointSpec ?? nearbySpec;
        const parameters = {
            legendCode: assignment.code,
            networkType: route?.description || sanitaryRouteDescription(assignment.code),
            classificationSource: "sanitary:connected-network",
            representation: "single-line",
            dimensionSource: endpointSpec
                ? "endpoint-circle"
                : nearbySpec
                    ? "nearby-sanitary-text"
                    : "unresolved",
            specStatus: resolvedSpec?.DN !== undefined && resolvedSpec.material ? "resolved" : "needs-review",
            propagationHops: assignment.hops,
        };
        if (resolvedSpec?.DN !== undefined)
            parameters.DN = resolvedSpec.DN;
        if (resolvedSpec?.material)
            parameters.material = resolvedSpec.material;
        propagated.push({
            entity,
            rule,
            lengthMm: entityLengthMm(entity),
            parameters,
            confidence: assignment.confidence,
            sourceIds: [
                entity.id,
                ...assignment.seed.sourceIds.filter((id) => id !== assignment.seed.entity.id),
                ...(endpointSpec ? [endpointSpec.circle.id] : []),
                ...(nearbySpec ? [nearbySpec.entity.id] : []),
            ],
            evidence: [
                "discipline:sanitary",
                `sanitary-network-propagation:${assignment.code}`,
                `seed:${assignment.seed.entity.id}`,
                `propagation-hops:${assignment.hops}`,
                `style-score:${assignment.styleScore}`,
                "geometry:connected-single-line",
                ...(endpointSpec
                    ? [
                        `endpoint-circle:${endpointSpec.circle.id}`,
                        `endpoint-spec:${endpointSpec.text.slice(0, 180)}`,
                    ]
                    : ["spec:needs-review"]),
            ],
        });
    }
    return propagated;
};
const parseSprinkler = (value, fallbackOrientation) => {
    const result = {};
    const normalized = value.replace(/,/g, ".");
    const k = normalized.match(/\bK\s*=?\s*(\d+(?:\.\d+)?)/i);
    if (k?.[1])
        result.K = Number(k[1]);
    const temp = normalized.match(/\b(57|68|74|79|93|100|141|182)\s*°?\s*C\b/i);
    if (temp?.[1])
        result.temperatureC = Number(temp[1]);
    if (/UPRIGHT|CAP[ _-]*SUS/i.test(value))
        result.orientation = "upright";
    else if (/PENDENT|PENDANT|CAP[ _-]*JOS/i.test(value))
        result.orientation = "pendent";
    else if (/SIDE[ _-]*WALL/i.test(value))
        result.orientation = "sidewall";
    else if (fallbackOrientation && fallbackOrientation !== "mixed")
        result.orientation = fallbackOrientation;
    return result;
};
const parseFireComponentParameters = (value) => {
    const result = {};
    const normalized = compact(value).replace(/,/g, ".");
    if (/CHECK[ _-]*VALVE|\bCLAPET[ĂA]?\b(?:[ _-]*(?:DE[ _-]*)?SENS)?|NON[ _-]*RETURN|\bNRV\b/i.test(normalized))
        result.type = "check";
    else if (/ELECTROVAN[ĂA]|SOLENOID[ _-]*VALVE/i.test(normalized))
        result.type = "solenoid";
    else if (/BUTTERFLY[ _-]*VALVE/i.test(normalized))
        result.type = "butterfly";
    else if (/BALL[ _-]*VALVE/i.test(normalized))
        result.type = "ball";
    else if (/GATE[ _-]*VALVE|OS&Y/i.test(normalized))
        result.type = "gate";
    else if (/SECTORIZARE|IZOLARE/i.test(normalized))
        result.type = "isolation";
    else if (/ROBINET[ _-]*GOLIRE|DRAIN/i.test(normalized))
        result.type = "drain";
    const flow = normalized.match(/\bQ\s*=?\s*(\d+(?:\.\d+)?)\s*(L\s*\/\s*S|M3\s*\/\s*H|M³\s*\/\s*H)\b/i);
    if (flow?.[1] && flow?.[2])
        result.flow = `${Number(flow[1])} ${flow[2].replace(/\s+/g, "")}`;
    const head = normalized.match(/\bH\s*=?\s*(\d+(?:\.\d+)?)\s*(?:MCA|M\b)/i);
    if (head?.[1])
        result.head = Number(head[1]);
    const power = normalized.match(/\bP\s*=?\s*(\d+(?:\.\d+)?)\s*KW\b/i);
    if (power?.[1])
        result.power = Number(power[1]);
    const volume = normalized.match(/\b(?:V\s*=?\s*)?(\d+(?:\.\d+)?)\s*M(?:3|³)\b/i);
    if (volume?.[1] && /REZERV|TANK/i.test(normalized))
        result.volume = Number(volume[1]);
    const hose = normalized.match(/\b(?:FURTUN|HOSE)[^0-9]{0,20}(\d+(?:\.\d+)?)\s*M\b/i);
    if (hose?.[1])
        result.hoseLengthM = Number(hose[1]);
    return result;
};
const buildSanitarySpecOwnership = (texts, routeEntities) => {
    const directRoutes = routeEntities
        .map((entity) => ({ entity, code: directSanitaryRouteCode(entity) }))
        .filter((item) => Boolean(item.code));
    const preliminary = new Map();
    const layerVotes = new Map();
    for (const candidate of texts) {
        const rawText = compact(typeof candidate.entity.metadata.text === "string" ? candidate.entity.metadata.text : candidate.text);
        const DN = parseEndpointNominalSize(rawText);
        const material = parseMaterial(rawText);
        if (DN === undefined || !material)
            continue;
        const byCode = new Map();
        for (const route of directRoutes) {
            const distance = distancePointToEntity(candidate.position, route.entity);
            const current = byCode.get(route.code);
            if (current === undefined || distance < current)
                byCode.set(route.code, distance);
        }
        const distances = [...byCode.entries()]
            .map(([code, distance]) => ({ code, distance }))
            .sort((a, b) => a.distance - b.distance || a.code.localeCompare(b.code));
        if (!distances[0] || distances[0].distance > 900)
            continue;
        const layer = compact(candidate.entity.layer).toUpperCase();
        preliminary.set(candidate.entity.id, { layer, distances });
        const votes = layerVotes.get(layer) ?? new Map();
        votes.set(distances[0].code, (votes.get(distances[0].code) ?? 0) + 1);
        layerVotes.set(layer, votes);
    }
    const layerOwners = new Map();
    for (const [layer, votes] of layerVotes) {
        const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
        const total = ranked.reduce((sum, [, count]) => sum + count, 0);
        const best = ranked[0];
        const second = ranked[1];
        if (!best || total < 3)
            continue;
        if (best[1] / total >= 0.8 && best[1] - (second?.[1] ?? 0) >= 2) {
            layerOwners.set(layer, best[0]);
        }
    }
    const ownership = new Map();
    for (const [textId, info] of preliminary) {
        const layerOwner = layerOwners.get(info.layer);
        if (layerOwner) {
            const ownerDistance = info.distances.find((item) => item.code === layerOwner)?.distance;
            if (ownerDistance !== undefined && ownerDistance <= 900)
                ownership.set(textId, layerOwner);
            continue;
        }
        const best = info.distances[0];
        const second = info.distances[1];
        if (!best || best.distance > 750)
            continue;
        const decisive = !second || second.distance - best.distance >= 120 || best.distance <= second.distance * 0.72;
        if (decisive)
            ownership.set(textId, best.code);
    }
    return ownership;
};
const findNearbySanitaryPipeSpec = (entity, texts, routeCode, routeEntities = [], specOwnership) => {
    let best;
    const normalizedRoute = compact(routeCode ?? "").toUpperCase();
    for (const candidate of texts) {
        if (isTakeoffReferenceEntity(candidate.entity))
            continue;
        const rawText = compact(typeof candidate.entity.metadata.text === "string"
            ? candidate.entity.metadata.text
            : candidate.text);
        const DN = parseEndpointNominalSize(rawText);
        const material = parseMaterial(rawText);
        // For sanitary plans, material+DN labels such as PP50 / PP110 are strong
        // specifications even when the visual circle is a nested block INSERT and
        // therefore no standalone CIRCLE exists in the AutoCAD export.
        if (DN === undefined || !material)
            continue;
        if (normalizedRoute && specOwnership) {
            const ownerCode = specOwnership.get(candidate.entity.id);
            if (!ownerCode || ownerCode !== normalizedRoute)
                continue;
        }
        const distance = distancePointToEntity(candidate.position, entity);
        // Exact Trace: a dimension note must actually sit on/next to the routed segment.
        // The real IC03 labels are all within ~476 mm of their owning line; 520 mm
        // leaves drafting tolerance without allowing labels to jump to another branch.
        if (distance > 520)
            continue;
        /* A material/DN note often sits between several sanitary branches. Assign it
         * only to the route that actually owns the note geometrically. This prevents
         * e.g. a PP110 label beside CM from leaking onto a nearby VM branch. */
        if (normalizedRoute && !specOwnership && routeEntities.length > 0) {
            let nearestRouteCode = "";
            let nearestRouteDistance = Number.POSITIVE_INFINITY;
            for (const routeEntity of routeEntities) {
                const candidateRouteCode = directSanitaryRouteCode(routeEntity);
                if (!candidateRouteCode || !STANDARD_SANITARY_ROUTE_CODES.has(candidateRouteCode))
                    continue;
                const routeDistance = distancePointToEntity(candidate.position, routeEntity);
                if (routeDistance < nearestRouteDistance) {
                    nearestRouteDistance = routeDistance;
                    nearestRouteCode = candidateRouteCode;
                }
            }
            if (nearestRouteCode &&
                nearestRouteCode !== normalizedRoute &&
                nearestRouteDistance + 100 < distance) {
                continue;
            }
        }
        const textLayer = compact(candidate.entity.layer).toUpperCase();
        const entityLayer = compact(entity.layer).toUpperCase();
        const routeLayerAffinity = normalizedRoute === "CB"
            ? /CMBUC|BUCAT/.test(textLayer)
            : normalizedRoute === "VM"
                ? /(?:CFT|CV|VENT)/.test(textLayer)
                : normalizedRoute === "CM"
                    ? /(?:CFT|CM|CANAL)/.test(textLayer) && !/CMBUC/.test(textLayer)
                    : normalizedRoute === "CD"
                        ? /COND|CD/.test(textLayer)
                        : false;
        const sameLayer = textLayer === entityLayer;
        const score = (routeLayerAffinity ? 5 : 0) +
            (sameLayer ? 3 : 0) +
            (distance <= 300 ? 4 : distance <= 500 ? 2 : 1);
        if (!best || score > best.score || (score === best.score && distance < best.distance)) {
            best = {
                entity: candidate.entity,
                text: rawText,
                distance,
                score,
                DN,
                material,
            };
        }
    }
    if (!best)
        return undefined;
    return {
        entity: best.entity,
        text: best.text,
        distanceMm: best.distance,
        ...(best.DN !== undefined ? { DN: best.DN } : {}),
        ...(best.material ? { material: best.material } : {}),
    };
};
const cleanSanitaryRouteDescription = (code, routes) => {
    const description = routes.find((route) => route.code === code)?.description ?? "";
    if (description &&
        description.length <= 160 &&
        !/\\P|\bNOTE?\b|LEGENDA/i.test(description)) {
        return description;
    }
    return sanitaryRouteDescription(code);
};
/*
 * Exact route/text trace for AutoCAD sanitary drawings.
 *
 * 1) the explicit complex-linetype code (52CM1510, 52CB1510, ...) owns the
 *    physical segment;
 * 2) PP/PVC/DN text is first assigned to its route family;
 * 3) the text becomes a seed on the nearest segment of that family;
 * 4) the specification propagates only through the geometrically connected
 *    graph of the SAME route code.  It never jumps from CM to VM/CB and never
 *    uses legend/reference geometry as quantity evidence.
 */
const applyExactSanitaryRouteTextTrace = (candidates, texts, specOwnership, routes) => {
    const direct = candidates
        .map((candidate, index) => ({ candidate, index, code: directSanitaryRouteCode(candidate.entity) }))
        .filter((item) => item.candidate.rule.discipline === "sanitary" &&
        item.candidate.parameters.representation === "single-line" &&
        Boolean(item.code) &&
        !isTakeoffReferenceEntity(item.candidate.entity));
    if (direct.length < 5)
        return;
    const pipeTextIds = new Set();
    for (const entry of texts) {
        const raw = compact(typeof entry.entity.metadata.text === "string" ? entry.entity.metadata.text : entry.text);
        if (parseEndpointNominalSize(raw) !== undefined && parseMaterial(raw))
            pipeTextIds.add(entry.entity.id);
    }
    // Explicit AutoCAD route identity is authoritative. Remove earlier proximity
    // guesses so the graph below can rebuild specification provenance cleanly.
    for (const item of direct) {
        const mappedRule = sanitaryRuleForRouteCode(item.code, item.candidate.rule);
        if (mappedRule)
            item.candidate.rule = mappedRule;
        item.candidate.parameters.legendCode = item.code;
        item.candidate.parameters.networkType = cleanSanitaryRouteDescription(item.code, routes);
        item.candidate.parameters.classificationSource = "sanitary:autocad-explicit-linetype";
        item.candidate.parameters.representation = "single-line";
        if (item.candidate.parameters.dimensionSource !== "endpoint-circle") {
            delete item.candidate.parameters.DN;
            delete item.candidate.parameters.material;
            delete item.candidate.parameters.specTextId;
            delete item.candidate.parameters.specDistanceMm;
            delete item.candidate.parameters.specTopologyDistanceMm;
            item.candidate.parameters.dimensionSource = "unresolved";
            item.candidate.parameters.specStatus = "needs-review";
            item.candidate.sourceIds = item.candidate.sourceIds.filter((id) => !pipeTextIds.has(id));
            item.candidate.evidence = item.candidate.evidence.filter((value) => !value.startsWith("sanitary-pipe-spec:"));
        }
    }
    const byCode = new Map();
    for (const item of direct) {
        const bucket = byCode.get(item.code) ?? [];
        bucket.push({ candidate: item.candidate, index: item.index });
        byCode.set(item.code, bucket);
    }
    for (const [code, bucket] of byCode) {
        const count = bucket.length;
        if (count === 0)
            continue;
        const adjacency = Array.from({ length: count }, () => []);
        for (let firstIndex = 0; firstIndex < count; firstIndex += 1) {
            const first = bucket[firstIndex]?.candidate;
            if (!first)
                continue;
            for (let secondIndex = firstIndex + 1; secondIndex < count; secondIndex += 1) {
                const second = bucket[secondIndex]?.candidate;
                if (!second)
                    continue;
                const connectionDistance = sanitaryConnectionDistance(first.entity, second.entity);
                if (!Number.isFinite(connectionDistance) || connectionDistance > 140)
                    continue;
                const traversal = Math.max(1, connectionDistance + Math.min(1200, (first.lengthMm + second.lengthMm) / 2));
                adjacency[firstIndex].push({ index: secondIndex, weight: traversal });
                adjacency[secondIndex].push({ index: firstIndex, weight: traversal });
            }
        }
        const seeds = [];
        for (const entry of texts) {
            if (isTakeoffReferenceEntity(entry.entity))
                continue;
            if (specOwnership.get(entry.entity.id) !== code)
                continue;
            const raw = compact(typeof entry.entity.metadata.text === "string" ? entry.entity.metadata.text : entry.text);
            const DN = parseEndpointNominalSize(raw);
            const material = parseMaterial(raw);
            if (DN === undefined || !material)
                continue;
            let nearestIndex = -1;
            let nearestDistance = Number.POSITIVE_INFINITY;
            for (let index = 0; index < count; index += 1) {
                const target = bucket[index]?.candidate;
                if (!target)
                    continue;
                const distance = distancePointToEntity(entry.position, target.entity);
                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearestIndex = index;
                }
            }
            // The real IC03 sheet contains one correctly-owned PP110 label about 638 mm
            // from an isolated CM segment.  700 mm is still local drafting proximity;
            // anything farther remains explicitly unresolved.
            if (nearestIndex < 0 || nearestDistance > 700)
                continue;
            seeds.push({
                candidateIndex: nearestIndex,
                textId: entry.entity.id,
                text: raw,
                material,
                DN,
                distanceMm: nearestDistance,
            });
        }
        if (seeds.length === 0)
            continue;
        const specSeeds = new Map();
        for (const seed of seeds) {
            const key = `${seed.material}|${seed.DN}`;
            const values = specSeeds.get(key) ?? [];
            values.push(seed);
            specSeeds.set(key, values);
        }
        const distancesByCandidate = Array.from({ length: count }, () => []);
        for (const [key, seedsForSpec] of specSeeds) {
            const [material, dnText] = key.split("|");
            const DN = Number(dnText);
            if (!material || !Number.isFinite(DN))
                continue;
            const distances = Array(count).fill(Number.POSITIVE_INFINITY);
            const owners = Array(count).fill(undefined);
            const queue = [];
            const push = (index, distance, seed) => {
                if (distance >= distances[index])
                    return;
                distances[index] = distance;
                owners[index] = seed;
                queue.push({ index, distance });
            };
            for (const seed of seedsForSpec)
                push(seed.candidateIndex, seed.distanceMm, seed);
            // Small graphs (<150 segments per route in the real file): an ordered-array
            // Dijkstra keeps this dependency-free and deterministic.
            while (queue.length > 0) {
                queue.sort((first, second) => first.distance - second.distance || first.index - second.index);
                const current = queue.shift();
                if (current.distance !== distances[current.index])
                    continue;
                const owner = owners[current.index];
                if (!owner)
                    continue;
                for (const edge of adjacency[current.index] ?? []) {
                    const nextDistance = current.distance + edge.weight;
                    if (nextDistance + 1e-6 < distances[edge.index]) {
                        distances[edge.index] = nextDistance;
                        owners[edge.index] = owner;
                        queue.push({ index: edge.index, distance: nextDistance });
                    }
                }
            }
            for (let index = 0; index < count; index += 1) {
                const distance = distances[index];
                const seed = owners[index];
                if (!Number.isFinite(distance) || !seed)
                    continue;
                distancesByCandidate[index].push({ key, material, DN, distance, seed });
            }
        }
        for (let index = 0; index < count; index += 1) {
            const candidate = bucket[index]?.candidate;
            if (!candidate || candidate.parameters.dimensionSource === "endpoint-circle")
                continue;
            const ranked = (distancesByCandidate[index] ?? [])
                .sort((first, second) => first.distance - second.distance || first.key.localeCompare(second.key));
            const best = ranked[0];
            if (!best)
                continue;
            // If two different diameter/material seeds reach the same piece at virtually
            // the same topological distance, do not fabricate a transition point.
            const second = ranked[1];
            const ambiguous = Boolean(second && second.key !== best.key && second.distance - best.distance <= 80);
            if (ambiguous) {
                candidate.parameters.dimensionSource = "topology-text-boundary";
                candidate.parameters.specStatus = "needs-review";
                candidate.parameters.specAlternatives = `${best.material} DN${best.DN} | ${second.material} DN${second.DN}`;
                candidate.evidence.push(`sanitary-spec-boundary:${candidate.entity.id}`);
                continue;
            }
            candidate.parameters.material = best.material;
            candidate.parameters.DN = best.DN;
            candidate.parameters.dimensionSource = "topology-text-trace";
            candidate.parameters.specStatus = "resolved";
            candidate.parameters.specTextId = best.seed.textId;
            candidate.parameters.specDistanceMm = Number(best.seed.distanceMm.toFixed(1));
            candidate.parameters.specTopologyDistanceMm = Number(best.distance.toFixed(1));
            if (!candidate.sourceIds.includes(best.seed.textId))
                candidate.sourceIds.push(best.seed.textId);
            candidate.evidence.push(`sanitary-topology-text:${code}:${best.material}:DN${best.DN}`, `spec-text:${best.seed.textId}`, `spec-topology-distance:${Math.round(best.distance)}mm`);
        }
        // Strong route consensus is allowed only when the drawing itself repeats the
        // same specification on at least five independent labels for this exact
        // AutoCAD route code and no competing specification exists anywhere on it.
        // This resolves disconnected pieces of a demonstrably uniform network (the
        // real IC03 CB route has 28 PP50 labels) without applying the old blind
        // proximity/majority propagation to mixed routes such as CM.
        if (specSeeds.size === 1 && seeds.length >= 5) {
            const [[onlyKey, onlySeeds]] = Array.from(specSeeds.entries());
            const [material, dnText] = onlyKey.split("|");
            const DN = Number(dnText);
            if (material && Number.isFinite(DN) && onlySeeds.length >= 5) {
                for (const entry of bucket) {
                    const candidate = entry.candidate;
                    if (candidate.parameters.dimensionSource === "endpoint-circle")
                        continue;
                    if (candidate.parameters.specStatus === "resolved")
                        continue;
                    if (candidate.parameters.specAlternatives)
                        continue;
                    candidate.parameters.material = material;
                    candidate.parameters.DN = DN;
                    candidate.parameters.dimensionSource = "route-text-consensus";
                    candidate.parameters.specStatus = "resolved";
                    candidate.parameters.specEvidenceCount = onlySeeds.length;
                    candidate.evidence.push(`sanitary-route-text-consensus:${code}:${material}:DN${DN}:${onlySeeds.length}`);
                }
            }
        }
    }
};
const findNearbyFirePipeSpec = (entity, texts, rule, legendMatch) => {
    let best;
    for (const candidate of texts) {
        if (isTakeoffReferenceEntity(candidate.entity))
            continue;
        const rawText = compact(typeof candidate.entity.metadata.text === "string"
            ? candidate.entity.metadata.text
            : candidate.text);
        const DN = parseNominalSize(rawText);
        const material = parseMaterial(rawText);
        if (DN === undefined && !material)
            continue;
        const distance = distancePointToEntity(candidate.position, entity);
        if (distance > 450)
            continue;
        // Un DN aflat lângă traseu nu este suficient. Cerem o legătură semantică
        // cu rețeaua (SPK/HI/fire), cu codul din legendă sau același layer.
        const candidateSearch = entitySearchText(candidate.entity);
        const subtypeRule = firePipeRuleFromText(candidateSearch);
        const sameSubtype = subtypeRule?.code === rule.code || rule.code === "FIR-PIPE";
        const legendCodeMatch = legendMatch
            ? codeAppearsAsToken(candidateSearch, legendMatch.route.code) ||
                codeAppearsAsToken(rawText, legendMatch.route.code)
            : false;
        const sameLayer = compact(candidate.entity.layer).toUpperCase() === compact(entity.layer).toUpperCase();
        const routeEstablishedByLegend = Boolean(legendMatch && distance <= 300);
        const fireRelevant = STRONG_LAYER_BY_DISCIPLINE.fire.test(candidateSearch) ||
            sameSubtype ||
            legendCodeMatch ||
            routeEstablishedByLegend;
        if (!fireRelevant && !(sameLayer && distance <= 220))
            continue;
        const score = (legendCodeMatch ? 4 : 0) +
            (sameSubtype ? 3 : 0) +
            (routeEstablishedByLegend ? 2 : 0) +
            (sameLayer ? 2 : 0) +
            (distance <= 180 ? 2 : distance <= 300 ? 1 : 0);
        if (!best || score > best.score || (score === best.score && distance < best.distance)) {
            best = {
                entity: candidate.entity,
                text: rawText,
                distance,
                score,
                ...(DN !== undefined ? { DN } : {}),
                ...(material ? { material } : {}),
            };
        }
    }
    if (!best)
        return undefined;
    return {
        entity: best.entity,
        text: best.text,
        ...(best.DN !== undefined ? { DN: best.DN } : {}),
        ...(best.material ? { material: best.material } : {}),
    };
};
const linearSignature = (candidate) => {
    const points = candidate.entity.points;
    const first = points[0];
    const last = points[points.length - 1];
    if (!first || !last)
        return candidate.entity.id;
    const a = `${Math.round(first.x / 5) * 5}:${Math.round(first.y / 5) * 5}`;
    const b = `${Math.round(last.x / 5) * 5}:${Math.round(last.y / 5) * 5}`;
    return [candidate.rule.code, candidate.entity.layer, ...[a, b].sort()].join("|");
};
const topologyNodeKey = (point, toleranceMm = 50) => `${Math.round(point.x / toleranceMm)}:${Math.round(point.y / toleranceMm)}`;
const candidateDn = (candidate) => {
    const value = candidate.parameters.DN;
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
};
const pointOnSegmentProjection = (point, start, end) => {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= 1e-9)
        return undefined;
    const t = ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared;
    const projected = { x: start.x + t * dx, y: start.y + t * dy, z: 0 };
    return { t, point: projected, distance: Math.hypot(point.x - projected.x, point.y - projected.y) };
};
const fireCandidatesShareNetwork = (first, second) => {
    if (first.rule.code === second.rule.code)
        return true;
    const firstLegend = typeof first.parameters.legendCode === "string" ? first.parameters.legendCode : "";
    const secondLegend = typeof second.parameters.legendCode === "string" ? second.parameters.legendCode : "";
    if (firstLegend && secondLegend && firstLegend === secondLegend)
        return true;
    const firstNetwork = typeof first.parameters.networkType === "string" ? compact(first.parameters.networkType) : "";
    const secondNetwork = typeof second.parameters.networkType === "string" ? compact(second.parameters.networkType) : "";
    if (firstNetwork && secondNetwork && firstNetwork === secondNetwork)
        return true;
    return compact(first.entity.layer).toUpperCase() === compact(second.entity.layer).toUpperCase();
};
const addUniqueTopologySplit = (segment, split) => {
    if (split.t <= 0.001 || split.t >= 0.999)
        return;
    if (segment.splitPoints.some((existing) => Math.abs(existing.t - split.t) < 0.002))
        return;
    segment.splitPoints.push(split);
};
const topologySegmentsFromFireCandidates = (candidates) => {
    const segments = [];
    for (const candidate of candidates) {
        if (candidate.rule.discipline !== "fire")
            continue;
        if (candidate.parameters.representation === "double-line")
            continue;
        const points = candidate.entity.points;
        for (let index = 1; index < points.length; index += 1) {
            const start = points[index - 1];
            const end = points[index];
            if (!start || !end || Math.hypot(end.x - start.x, end.y - start.y) < 100)
                continue;
            segments.push({
                candidate,
                sourceId: `${candidate.entity.id}:${index - 1}`,
                start,
                end,
                splitPoints: [
                    { t: 0, point: start, reason: "endpoint" },
                    { t: 1, point: end, reason: "endpoint" },
                ],
            });
        }
    }
    const snapToleranceMm = 35;
    for (let firstIndex = 0; firstIndex < segments.length; firstIndex += 1) {
        const first = segments[firstIndex];
        if (!first)
            continue;
        const firstMinX = Math.min(first.start.x, first.end.x) - snapToleranceMm;
        const firstMaxX = Math.max(first.start.x, first.end.x) + snapToleranceMm;
        const firstMinY = Math.min(first.start.y, first.end.y) - snapToleranceMm;
        const firstMaxY = Math.max(first.start.y, first.end.y) + snapToleranceMm;
        for (let secondIndex = firstIndex + 1; secondIndex < segments.length; secondIndex += 1) {
            const second = segments[secondIndex];
            if (!second || !fireCandidatesShareNetwork(first.candidate, second.candidate))
                continue;
            if (Math.max(second.start.x, second.end.x) + snapToleranceMm < firstMinX ||
                Math.min(second.start.x, second.end.x) - snapToleranceMm > firstMaxX ||
                Math.max(second.start.y, second.end.y) + snapToleranceMm < firstMinY ||
                Math.min(second.start.y, second.end.y) - snapToleranceMm > firstMaxY)
                continue;
            const firstEndpoints = [["start", first.start], ["end", first.end]];
            for (const [side, endpoint] of firstEndpoints) {
                const projection = pointOnSegmentProjection(endpoint, second.start, second.end);
                if (!projection || projection.t <= 0.01 || projection.t >= 0.99 || projection.distance > snapToleranceMm)
                    continue;
                addUniqueTopologySplit(second, { t: projection.t, point: projection.point, reason: "t-junction" });
                if (side === "start")
                    first.snappedStart = projection.point;
                else
                    first.snappedEnd = projection.point;
            }
            const secondEndpoints = [["start", second.start], ["end", second.end]];
            for (const [side, endpoint] of secondEndpoints) {
                const projection = pointOnSegmentProjection(endpoint, first.start, first.end);
                if (!projection || projection.t <= 0.01 || projection.t >= 0.99 || projection.distance > snapToleranceMm)
                    continue;
                addUniqueTopologySplit(first, { t: projection.t, point: projection.point, reason: "t-junction" });
                if (side === "start")
                    second.snappedStart = projection.point;
                else
                    second.snappedEnd = projection.point;
            }
            /*
             * 2.3.8.3: o intersecție interior/interior NU dovedește o conexiune hidraulică.
             * Două conducte pot traversa grafic aceeași coordonată la cote diferite.
             * Pentru inferența de fiting acceptăm doar endpoint comun / endpoint pe traseu
             * (T-junction) ori o piesă explicită din DWG. O cruce desenată numai ca două
             * linii care se intersectează rămâne de verificat dacă nu există simbol/bloc.
             */
        }
    }
    return segments;
};
const buildFireTopologyItems = (candidates, startIndex) => {
    const nodes = new Map();
    const addConnection = (point, connection, reason) => {
        const key = topologyNodeKey(point, 40);
        const current = nodes.get(key);
        if (current) {
            current.connections.push(connection);
            current.reasons.add(reason);
        }
        else {
            nodes.set(key, { point, connections: [connection], reasons: new Set([reason]) });
        }
    };
    for (const raw of topologySegmentsFromFireCandidates(candidates)) {
        const ordered = [...raw.splitPoints]
            .sort((a, b) => a.t - b.t)
            .map((split) => {
            if (split.t <= 0.001 && raw.snappedStart)
                return { ...split, point: raw.snappedStart, reason: "snap" };
            if (split.t >= 0.999 && raw.snappedEnd)
                return { ...split, point: raw.snappedEnd, reason: "snap" };
            return split;
        });
        for (let index = 1; index < ordered.length; index += 1) {
            const previous = ordered[index - 1];
            const current = ordered[index];
            if (!previous || !current)
                continue;
            const dx = current.point.x - previous.point.x;
            const dy = current.point.y - previous.point.y;
            const length = Math.hypot(dx, dy);
            if (length < 1)
                continue;
            const ux = dx / length;
            const uy = dy / length;
            const splitSourceId = `${raw.sourceId}:v${index - 1}`;
            addConnection(previous.point, { candidate: raw.candidate, sourceId: splitSourceId, dx: ux, dy: uy }, previous.reason);
            addConnection(current.point, { candidate: raw.candidate, sourceId: splitSourceId, dx: -ux, dy: -uy }, current.reason);
        }
    }
    const output = [];
    let itemIndex = startIndex;
    for (const { point, connections: rawConnections, reasons } of nodes.values()) {
        const bySegment = new Map();
        for (const connection of rawConnections)
            bySegment.set(connection.sourceId, connection);
        const connections = [...bySegment.values()];
        if (connections.length < 2)
            continue;
        const sourceIds = [...new Set(connections.flatMap((connection) => connection.candidate.sourceIds))];
        const confidencePenalty = reasons.has("t-junction") || reasons.has("snap") ? 0.02 : 0;
        const confidence = Number(Math.max(0.5, Math.min(...connections.map((connection) => connection.candidate.confidence), 0.9) - confidencePenalty).toFixed(2));
        const dns = [...new Set(connections.map((connection) => candidateDn(connection.candidate)).filter((value) => value !== undefined))].sort((a, b) => b - a);
        const materials = [...new Set(connections.map((connection) => connection.candidate.parameters.material).filter((value) => typeof value === "string" && value.length > 0))];
        let code;
        let label;
        let kind;
        const parameters = {
            inferenceSource: "network-topology",
            topologyNodeKey: topologyNodeKey(point, 40),
            connectedBranches: connections.length,
            virtualSplit: reasons.has("t-junction") || reasons.has("snap"),
        };
        if (connections.length === 2) {
            const first = connections[0];
            const second = connections[1];
            if (!first || !second)
                continue;
            const raysAngle = angleBetweenConnections(first, second);
            if (isStraightAxisAngle(raysAngle) && dns.length >= 2) {
                code = "FIR-RED";
                label = "Reducție conductă incendiu";
                kind = "fire-reducer";
                parameters.DN1 = dns[0] ?? 0;
                parameters.DN2 = dns[dns.length - 1] ?? 0;
            }
            else {
                const elbow = elbowNominalAngle(first, second);
                if (!elbow)
                    continue;
                code = "FIR-ELB";
                label = `Cot ${elbow.nominal}° conductă incendiu`;
                kind = "fire-elbow";
                parameters.angle = elbow.nominal;
                if (dns.length === 1)
                    parameters.DN = dns[0] ?? 0;
                reasons.add(`measured-angle:${elbow.measured.toFixed(1)}`);
            }
        }
        else if (connections.length === 3) {
            const geometry = branchNodeGeometry(connections);
            if (!geometry)
                continue;
            if (geometry.branchAngle === 45) {
                code = "FIR-Y";
                label = "Ramificație Y 45° conductă incendiu";
                kind = "fire-wye";
                parameters.branchAngle = 45;
            }
            else {
                code = "FIR-TEE";
                label = "Teu 90° conductă incendiu";
                kind = "fire-tee";
                parameters.branchAngle = 90;
            }
            if (dns.length === 1)
                parameters.DN = dns[0] ?? 0;
            else if (dns.length > 1) {
                parameters.DNs = dns.join("/");
                parameters.reducing = true;
            }
            reasons.add(`measured-branch-angle:${geometry.measuredBranchAngle.toFixed(1)}`);
        }
        else if (connections.length === 4) {
            if (!isOrthogonalCrossNode(connections))
                continue;
            code = "FIR-CROSS";
            label = "Cruce 90° conductă incendiu";
            kind = "fire-cross";
            if (dns.length === 1)
                parameters.DN = dns[0] ?? 0;
            else if (dns.length > 1)
                parameters.DNs = dns.join("/");
        }
        else {
            continue;
        }
        if (materials.length === 1)
            parameters.material = materials[0] ?? "";
        const missingDn = dns.length === 0;
        parameters.specStatus = missingDn ? "needs-review" : "resolved";
        output.push({
            id: `DISC-FIT-${String(itemIndex++).padStart(5, "0")}`,
            discipline: "fire",
            code,
            label,
            category: "Fitinguri",
            kind,
            parameters,
            quantity: 1,
            unit: "buc",
            x: point.x,
            y: point.y,
            confidence,
            status: confidence >= 0.72 && !missingDn ? "resolved" : "unresolved",
            reviewRequired: confidence < 0.82 || missingDn,
            evidence: [
                "discipline:fire",
                "fitting-inference:network-topology",
                "fitting-angle-policy:strict-45-90",
                `node-degree:${connections.length}`,
                ...(reasons.has("t-junction") || reasons.has("snap") ? ["topology:virtual-t-junction-split"] : []),
                ...[...reasons].filter((reason) => reason.startsWith("measured-angle:") || reason.startsWith("measured-branch-angle:")),
                `source-segments:${connections.map((connection) => connection.sourceId).join(",")}`,
            ],
            sourceIds,
        });
    }
    return { items: output, nextIndex: itemIndex };
};
const pipeCandidatesShareNetwork = (first, second, discipline) => {
    if (first.rule.discipline !== discipline || second.rule.discipline !== discipline)
        return false;
    if (first.rule.code === second.rule.code)
        return true;
    const firstLegend = typeof first.parameters.legendCode === "string" ? first.parameters.legendCode : "";
    const secondLegend = typeof second.parameters.legendCode === "string" ? second.parameters.legendCode : "";
    if (firstLegend && secondLegend && firstLegend === secondLegend)
        return true;
    const firstNetwork = typeof first.parameters.networkType === "string" ? compact(first.parameters.networkType) : "";
    const secondNetwork = typeof second.parameters.networkType === "string" ? compact(second.parameters.networkType) : "";
    return Boolean(firstNetwork && secondNetwork && firstNetwork === secondNetwork);
};
const topologySegmentsFromPipeCandidates = (candidates, discipline) => {
    const segments = [];
    for (const candidate of candidates) {
        if (candidate.rule.discipline !== discipline)
            continue;
        if (candidate.parameters.representation === "double-line")
            continue;
        if (discipline === "sanitary" &&
            candidate.evidence.includes("sanitary-single-line-skipped:parallel-pair"))
            continue;
        if (candidate.entity.type !== "line" && candidate.entity.type !== "polyline")
            continue;
        const points = candidate.entity.points;
        for (let index = 1; index < points.length; index += 1) {
            const start = points[index - 1];
            const end = points[index];
            if (!start || !end || Math.hypot(end.x - start.x, end.y - start.y) < 60)
                continue;
            segments.push({
                candidate,
                sourceId: `${candidate.entity.id}:${index - 1}`,
                start,
                end,
                splitPoints: [
                    { t: 0, point: start, reason: "endpoint" },
                    { t: 1, point: end, reason: "endpoint" },
                ],
            });
        }
    }
    const snapToleranceMm = discipline === "sanitary" ? 55 : 35;
    for (let firstIndex = 0; firstIndex < segments.length; firstIndex += 1) {
        const first = segments[firstIndex];
        if (!first)
            continue;
        const firstMinX = Math.min(first.start.x, first.end.x) - snapToleranceMm;
        const firstMaxX = Math.max(first.start.x, first.end.x) + snapToleranceMm;
        const firstMinY = Math.min(first.start.y, first.end.y) - snapToleranceMm;
        const firstMaxY = Math.max(first.start.y, first.end.y) + snapToleranceMm;
        for (let secondIndex = firstIndex + 1; secondIndex < segments.length; secondIndex += 1) {
            const second = segments[secondIndex];
            if (!second || !pipeCandidatesShareNetwork(first.candidate, second.candidate, discipline))
                continue;
            if (Math.max(second.start.x, second.end.x) + snapToleranceMm < firstMinX ||
                Math.min(second.start.x, second.end.x) - snapToleranceMm > firstMaxX ||
                Math.max(second.start.y, second.end.y) + snapToleranceMm < firstMinY ||
                Math.min(second.start.y, second.end.y) - snapToleranceMm > firstMaxY)
                continue;
            const firstEndpoints = [["start", first.start], ["end", first.end]];
            for (const [side, endpoint] of firstEndpoints) {
                const projection = pointOnSegmentProjection(endpoint, second.start, second.end);
                if (!projection || projection.t <= 0.01 || projection.t >= 0.99 || projection.distance > snapToleranceMm)
                    continue;
                addUniqueTopologySplit(second, { t: projection.t, point: projection.point, reason: "t-junction" });
                if (side === "start")
                    first.snappedStart = projection.point;
                else
                    first.snappedEnd = projection.point;
            }
            const secondEndpoints = [["start", second.start], ["end", second.end]];
            for (const [side, endpoint] of secondEndpoints) {
                const projection = pointOnSegmentProjection(endpoint, first.start, first.end);
                if (!projection || projection.t <= 0.01 || projection.t >= 0.99 || projection.distance > snapToleranceMm)
                    continue;
                addUniqueTopologySplit(first, { t: projection.t, point: projection.point, reason: "t-junction" });
                if (side === "start")
                    second.snappedStart = projection.point;
                else
                    second.snappedEnd = projection.point;
            }
            /*
             * 2.3.8.3: nu transformăm automat o simplă încrucișare 2D într-un nod.
             * Conexiunea trebuie dovedită prin endpoint / T-junction / simbol explicit.
             */
        }
    }
    return segments;
};
const angleBetweenConnections = (first, second) => {
    const dot = Math.max(-1, Math.min(1, first.dx * second.dx + first.dy * second.dy));
    return Math.acos(dot) * 180 / Math.PI;
};
const FITTING_ANGLE_TOLERANCE_DEG = 3;
const STRAIGHT_AXIS_TOLERANCE_DEG = 6;
const nominalFittingAngle = (angleDeg) => {
    if (Math.abs(angleDeg - 45) <= FITTING_ANGLE_TOLERANCE_DEG)
        return 45;
    if (Math.abs(angleDeg - 90) <= FITTING_ANGLE_TOLERANCE_DEG)
        return 90;
    return undefined;
};
const isStraightAxisAngle = (angleDeg) => Math.abs(180 - angleDeg) <= STRAIGHT_AXIS_TOLERANCE_DEG;
const elbowNominalAngle = (first, second) => {
    const raysAngle = angleBetweenConnections(first, second);
    const measured = 180 - raysAngle;
    const nominal = nominalFittingAngle(measured);
    return nominal ? { nominal, measured } : undefined;
};
const branchNodeGeometry = (connections) => {
    if (connections.length !== 3)
        return undefined;
    const pairs = [];
    for (let i = 0; i < 3; i += 1) {
        for (let j = i + 1; j < 3; j += 1) {
            const first = connections[i];
            const second = connections[j];
            if (first && second)
                pairs.push({ i, j, angle: angleBetweenConnections(first, second) });
        }
    }
    pairs.sort((a, b) => b.angle - a.angle);
    const main = pairs[0];
    if (!main || !isStraightAxisAngle(main.angle))
        return undefined;
    const branchIndex = [0, 1, 2].find((index) => index !== main.i && index !== main.j);
    const branch = branchIndex !== undefined ? connections[branchIndex] : undefined;
    const firstMain = connections[main.i];
    const secondMain = connections[main.j];
    if (!branch || !firstMain || !secondMain)
        return undefined;
    const measuredBranchAngle = Math.min(angleBetweenConnections(branch, firstMain), angleBetweenConnections(branch, secondMain));
    const branchAngle = nominalFittingAngle(measuredBranchAngle);
    return branchAngle
        ? { branchAngle, measuredBranchAngle, mainPairAngle: main.angle }
        : undefined;
};
const isOrthogonalCrossNode = (connections) => {
    if (connections.length !== 4)
        return false;
    const pairings = [
        [[0, 1], [2, 3]],
        [[0, 2], [1, 3]],
        [[0, 3], [1, 2]],
    ];
    for (const [firstPair, secondPair] of pairings) {
        const a = connections[firstPair[0]];
        const b = connections[firstPair[1]];
        const c = connections[secondPair[0]];
        const d = connections[secondPair[1]];
        if (!a || !b || !c || !d)
            continue;
        const firstAxis = angleBetweenConnections(a, b);
        const secondAxis = angleBetweenConnections(c, d);
        if (!isStraightAxisAngle(firstAxis) || !isStraightAxisAngle(secondAxis))
            continue;
        const rawAxisAngle = angleBetweenConnections(a, c);
        const acuteAxisAngle = Math.min(rawAxisAngle, 180 - rawAxisAngle);
        if (nominalFittingAngle(acuteAxisAngle) === 90)
            return true;
    }
    return false;
};
const parseExplicitFittingAngle = (value) => {
    const normalized = compact(value);
    if (/(?:^|[^0-9])45(?:\s*(?:°|DEG|GRADE))?(?:[^0-9]|$)/i.test(normalized))
        return 45;
    if (/(?:^|[^0-9])90(?:\s*(?:°|DEG|GRADE))?(?:[^0-9]|$)/i.test(normalized))
        return 90;
    return undefined;
};
const buildPipeTopologyItems = (candidates, startIndex, discipline) => {
    const nodes = new Map();
    const addConnection = (point, connection, reason) => {
        const key = topologyNodeKey(point, discipline === "sanitary" ? 55 : 40);
        const current = nodes.get(key);
        if (current) {
            current.connections.push(connection);
            current.reasons.add(reason);
        }
        else {
            nodes.set(key, { point, connections: [connection], reasons: new Set([reason]) });
        }
    };
    for (const raw of topologySegmentsFromPipeCandidates(candidates, discipline)) {
        const ordered = [...raw.splitPoints]
            .sort((a, b) => a.t - b.t)
            .map((split) => {
            if (split.t <= 0.001 && raw.snappedStart)
                return { ...split, point: raw.snappedStart, reason: "snap" };
            if (split.t >= 0.999 && raw.snappedEnd)
                return { ...split, point: raw.snappedEnd, reason: "snap" };
            return split;
        });
        for (let index = 1; index < ordered.length; index += 1) {
            const previous = ordered[index - 1];
            const current = ordered[index];
            if (!previous || !current)
                continue;
            const dx = current.point.x - previous.point.x;
            const dy = current.point.y - previous.point.y;
            const length = Math.hypot(dx, dy);
            if (length < 1)
                continue;
            const ux = dx / length;
            const uy = dy / length;
            const splitSourceId = `${raw.sourceId}:v${index - 1}`;
            addConnection(previous.point, { candidate: raw.candidate, sourceId: splitSourceId, dx: ux, dy: uy }, previous.reason);
            addConnection(current.point, { candidate: raw.candidate, sourceId: splitSourceId, dx: -ux, dy: -uy }, current.reason);
        }
    }
    const output = [];
    let itemIndex = startIndex;
    const prefix = discipline === "sanitary" ? "SAN" : "TH";
    const labels = discipline === "sanitary"
        ? { elbow: "Cot conductă sanitară", tee: "Teu conductă sanitară", wye: "Ramificație Y conductă sanitară", reducer: "Reducție conductă sanitară", cross: "Cruce conductă sanitară" }
        : { elbow: "Cot conductă termică", tee: "Teu conductă termică", wye: "Ramificație Y conductă termică", reducer: "Reducție conductă termică", cross: "Cruce conductă termică" };
    for (const { point, connections: rawConnections, reasons } of nodes.values()) {
        const bySegment = new Map();
        for (const connection of rawConnections)
            bySegment.set(connection.sourceId, connection);
        const connections = [...bySegment.values()];
        if (connections.length < 2 || connections.length > 4)
            continue;
        const sourceIds = [...new Set(connections.flatMap((connection) => connection.candidate.sourceIds))];
        const dns = [...new Set(connections.map((connection) => candidateDn(connection.candidate)).filter((value) => value !== undefined))].sort((a, b) => b - a);
        const materials = [...new Set(connections.map((connection) => connection.candidate.parameters.material).filter((value) => typeof value === "string" && value.length > 0))];
        const confidencePenalty = reasons.has("t-junction") || reasons.has("snap") ? 0.03 : 0;
        const confidence = Number(Math.max(0.5, Math.min(...connections.map((connection) => connection.candidate.confidence), 0.91) - confidencePenalty).toFixed(2));
        let code = "";
        let label = "";
        let kind = "";
        const parameters = {
            inferenceSource: "network-topology",
            topologyNodeKey: topologyNodeKey(point, discipline === "sanitary" ? 55 : 40),
            connectedBranches: connections.length,
            virtualSplit: reasons.has("t-junction") || reasons.has("snap"),
        };
        if (connections.length === 2) {
            const first = connections[0];
            const second = connections[1];
            if (!first || !second)
                continue;
            const raysAngle = angleBetweenConnections(first, second);
            if (isStraightAxisAngle(raysAngle) && dns.length >= 2) {
                code = `${prefix}-RED`;
                label = labels.reducer;
                kind = `${discipline}-reducer`;
                parameters.DN1 = dns[0] ?? 0;
                parameters.DN2 = dns[dns.length - 1] ?? 0;
            }
            else {
                const elbow = elbowNominalAngle(first, second);
                if (!elbow)
                    continue;
                code = `${prefix}-ELB`;
                label = `${labels.elbow.replace("Cot ", `Cot ${elbow.nominal}° `)}`;
                kind = `${discipline}-elbow`;
                parameters.angle = elbow.nominal;
                if (dns.length === 1)
                    parameters.DN = dns[0] ?? 0;
                reasons.add(`measured-angle:${elbow.measured.toFixed(1)}`);
            }
        }
        else if (connections.length === 3) {
            const geometry = branchNodeGeometry(connections);
            if (!geometry)
                continue;
            if (geometry.branchAngle === 45) {
                code = `${prefix}-Y`;
                label = `${labels.wye} 45°`;
                kind = `${discipline}-wye`;
                parameters.branchAngle = 45;
            }
            else {
                code = `${prefix}-TEE`;
                label = `${labels.tee} 90°`;
                kind = `${discipline}-tee`;
                parameters.branchAngle = 90;
            }
            if (dns.length === 1)
                parameters.DN = dns[0] ?? 0;
            else if (dns.length > 1) {
                parameters.DNs = dns.join("/");
                parameters.reducing = true;
            }
            reasons.add(`measured-branch-angle:${geometry.measuredBranchAngle.toFixed(1)}`);
        }
        else {
            if (!isOrthogonalCrossNode(connections))
                continue;
            code = `${prefix}-CROSS`;
            label = `${labels.cross} 90°`;
            kind = `${discipline}-cross`;
            if (dns.length === 1)
                parameters.DN = dns[0] ?? 0;
            else if (dns.length > 1)
                parameters.DNs = dns.join("/");
        }
        if (materials.length === 1)
            parameters.material = materials[0] ?? "";
        const missingDn = dns.length === 0;
        parameters.specStatus = missingDn ? "needs-review" : "resolved";
        output.push({
            id: `DISC-FIT-${String(itemIndex++).padStart(5, "0")}`,
            discipline,
            code,
            label,
            category: "Fitinguri",
            kind,
            parameters,
            quantity: 1,
            unit: "buc",
            x: point.x,
            y: point.y,
            confidence,
            status: confidence >= 0.72 && !missingDn ? "resolved" : "unresolved",
            reviewRequired: confidence < 0.84 || missingDn,
            evidence: [
                `discipline:${discipline}`,
                "fitting-inference:network-topology",
                "fitting-angle-policy:strict-45-90",
                `node-degree:${connections.length}`,
                ...(reasons.has("t-junction") || reasons.has("snap") ? ["topology:virtual-t-junction-split"] : []),
                ...[...reasons].filter((reason) => reason.startsWith("measured-angle:") || reason.startsWith("measured-branch-angle:")),
                `source-segments:${connections.map((connection) => connection.sourceId).join(",")}`,
            ],
            sourceIds,
        });
    }
    return { items: output, nextIndex: itemIndex };
};
const cableTrayWidth = (candidate) => {
    const value = candidate.parameters.widthMm;
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
};
const buildCableTrayTopologyItems = (candidates, startIndex) => {
    const trayCandidates = candidates.filter((candidate) => candidate.rule.discipline === "electrical" && candidate.rule.code === "EL-JG");
    const nodes = new Map();
    const addConnection = (point, connection, reason) => {
        const key = topologyNodeKey(point, 40);
        const current = nodes.get(key);
        if (current) {
            current.connections.push(connection);
            current.reasons.add(reason);
        }
        else {
            nodes.set(key, { point, connections: [connection], reasons: new Set([reason]) });
        }
    };
    for (const raw of topologySegmentsFromPipeCandidates(trayCandidates, "electrical")) {
        const ordered = [...raw.splitPoints]
            .sort((a, b) => a.t - b.t)
            .map((split) => {
            if (split.t <= 0.001 && raw.snappedStart)
                return { ...split, point: raw.snappedStart, reason: "snap" };
            if (split.t >= 0.999 && raw.snappedEnd)
                return { ...split, point: raw.snappedEnd, reason: "snap" };
            return split;
        });
        for (let index = 1; index < ordered.length; index += 1) {
            const previous = ordered[index - 1];
            const current = ordered[index];
            if (!previous || !current)
                continue;
            const dx = current.point.x - previous.point.x;
            const dy = current.point.y - previous.point.y;
            const length = Math.hypot(dx, dy);
            if (length < 1)
                continue;
            const sourceId = `${raw.sourceId}:v${index - 1}`;
            addConnection(previous.point, { candidate: raw.candidate, sourceId, dx: dx / length, dy: dy / length }, previous.reason);
            addConnection(current.point, { candidate: raw.candidate, sourceId, dx: -dx / length, dy: -dy / length }, current.reason);
        }
    }
    const output = [];
    let itemIndex = startIndex;
    for (const { point, connections: rawConnections, reasons } of nodes.values()) {
        const bySegment = new Map();
        for (const connection of rawConnections)
            bySegment.set(connection.sourceId, connection);
        const connections = [...bySegment.values()];
        if (connections.length < 2 || connections.length > 4)
            continue;
        const widths = [...new Set(connections
                .map((connection) => cableTrayWidth(connection.candidate))
                .filter((value) => value !== undefined))].sort((a, b) => b - a);
        const sourceIds = [...new Set(connections.flatMap((connection) => connection.candidate.sourceIds))];
        const parameters = {
            inferenceSource: "cable-tray-topology",
            topologyNodeKey: topologyNodeKey(point, 40),
            connectedBranches: connections.length,
            virtualSplit: reasons.has("t-junction") || reasons.has("snap"),
        };
        let code;
        let label;
        let kind;
        if (connections.length === 2) {
            const first = connections[0];
            const second = connections[1];
            if (!first || !second)
                continue;
            const raysAngle = angleBetweenConnections(first, second);
            if (isStraightAxisAngle(raysAngle)) {
                if (widths.length < 2)
                    continue;
                code = "EL-JG-RED";
                label = "Reducție tavă";
                kind = "tray-reducer";
                parameters.width1 = widths[0] ?? 0;
                parameters.width2 = widths[widths.length - 1] ?? 0;
            }
            else {
                const elbow = elbowNominalAngle(first, second);
                if (!elbow)
                    continue;
                code = elbow.nominal === 45 ? "EL-JG-E45" : "EL-JG-E90";
                label = `Cot tavă ${elbow.nominal}°`;
                kind = elbow.nominal === 45 ? "tray-elbow-45" : "tray-elbow-90";
                parameters.angle = elbow.nominal;
                if (widths.length === 1)
                    parameters.width = widths[0] ?? 0;
            }
        }
        else if (connections.length === 3) {
            const geometry = branchNodeGeometry(connections);
            if (!geometry)
                continue;
            code = "EL-JG-TEE";
            label = "Teu tavă";
            kind = "tray-tee";
            parameters.branchAngle = geometry.branchAngle;
            if (widths.length === 1)
                parameters.width = widths[0] ?? 0;
            else if (widths.length > 1) {
                parameters.widths = widths.join("/");
                parameters.reducing = true;
            }
        }
        else {
            if (!isOrthogonalCrossNode(connections))
                continue;
            code = "EL-JG-CROSS";
            label = "Cruce tavă";
            kind = "tray-cross";
            if (widths.length === 1)
                parameters.width = widths[0] ?? 0;
            else if (widths.length > 1)
                parameters.widths = widths.join("/");
        }
        const confidence = Number(Math.max(0.58, Math.min(...connections.map((connection) => connection.candidate.confidence), 0.91) -
            (reasons.has("t-junction") || reasons.has("snap") ? 0.03 : 0)).toFixed(2));
        output.push({
            id: `DISC-ELFIT-${String(itemIndex++).padStart(5, "0")}`,
            discipline: "electrical",
            code,
            label,
            category: "Fitinguri căi de cablu",
            kind,
            parameters,
            quantity: 1,
            unit: "buc",
            x: point.x,
            y: point.y,
            confidence,
            status: confidence >= 0.72 ? "resolved" : "unresolved",
            reviewRequired: confidence < 0.84 || widths.length === 0,
            evidence: [
                "discipline:electrical",
                "fitting-inference:cable-tray-topology",
                "crossing-policy:endpoint-or-t-junction-required",
                `node-degree:${connections.length}`,
                `source-segments:${connections.map((connection) => connection.sourceId).join(",")}`,
            ],
            sourceIds,
        });
    }
    return { items: output, nextIndex: itemIndex };
};
const partitionSystemConfig = (system) => {
    const normalized = (system ?? "").toUpperCase();
    if (normalized.startsWith("W111"))
        return { boardsPerFace: 1, frames: 1, assumed: false };
    if (normalized.startsWith("W112"))
        return { boardsPerFace: 2, frames: 1, assumed: false };
    if (normalized.startsWith("W113"))
        return { boardsPerFace: 3, frames: 1, assumed: false };
    if (normalized.startsWith("W115"))
        return { boardsPerFace: 2, frames: 2, assumed: false };
    if (normalized.startsWith("W116"))
        return { boardsPerFace: 2, frames: 2, assumed: false };
    return { boardsPerFace: 1, frames: 1, assumed: true };
};
const buildPartitionDerivedItems = (candidates, startIndex) => {
    const output = [];
    let itemIndex = startIndex;
    const push = (candidate, code, label, category, kind, quantity, unit, parameters, confidence, reviewRequired, evidence) => {
        if (!Number.isFinite(quantity) || quantity <= 0)
            return;
        const position = entityPosition(candidate.entity);
        output.push({
            id: `DISC-PART-${String(itemIndex++).padStart(5, "0")}`,
            discipline: "partition",
            code,
            label,
            category,
            kind,
            parameters,
            quantity: Number(quantity.toFixed(3)),
            unit,
            ...(unit === "m" ? { lengthMm: quantity * 1000 } : {}),
            layer: candidate.entity.layer,
            x: position.x,
            y: position.y,
            confidence,
            status: reviewRequired ? "unresolved" : "resolved",
            reviewRequired,
            evidence: ["discipline:partition", "material-takeoff:derived-from-wall", ...evidence],
            sourceIds: [...new Set(candidate.sourceIds)],
        });
    };
    for (const candidate of candidates) {
        if (candidate.rule.discipline !== "partition" || candidate.rule.kind !== "partition-wall")
            continue;
        const heightMm = typeof candidate.parameters.heightMm === "number" ? candidate.parameters.heightMm : undefined;
        if (!heightMm || heightMm <= 0)
            continue;
        const lengthM = candidate.lengthMm / 1000;
        const heightM = heightMm / 1000;
        const system = typeof candidate.parameters.system === "string" ? candidate.parameters.system : undefined;
        const config = partitionSystemConfig(system);
        const wetFacesRaw = typeof candidate.parameters.adjacentWetFaces === "number" ? candidate.parameters.adjacentWetFaces : 0;
        const wetFaces = Math.max(0, Math.min(2, Math.round(wetFacesRaw)));
        const explicitBoardType = typeof candidate.parameters.boardType === "string" ? candidate.parameters.boardType : undefined;
        const boardThicknessMm = typeof candidate.parameters.boardThicknessMm === "number" ? candidate.parameters.boardThicknessMm : undefined;
        const faceArea = lengthM * heightM;
        const totalBoardArea = faceArea * 2 * config.boardsPerFace;
        const baseParameters = {
            ...(system ? { system } : {}),
            heightMm,
            wallLengthMm: candidate.lengthMm,
            boardsPerFace: config.boardsPerFace,
            frameCount: config.frames,
            areaBasis: "gross-wall-before-openings",
            ...(boardThicknessMm ? { boardThicknessMm } : {}),
        };
        if (explicitBoardType) {
            const code = explicitBoardType === "H2" ? "PART-BOARD-H2" : explicitBoardType === "DF" ? "PART-BOARD-DF" : explicitBoardType === "DIAMANT" ? "PART-BOARD-DIAMANT" : "PART-BOARD-A";
            const label = explicitBoardType === "H2"
                ? "Placă gips-carton rezistentă la umiditate (verde/H2)"
                : explicitBoardType === "DF"
                    ? "Placă gips-carton rezistentă la foc (DF/GKF)"
                    : explicitBoardType === "DIAMANT"
                        ? "Placă gips-carton de înaltă rezistență"
                        : "Placă gips-carton standard";
            push(candidate, code, label, "Plăci gips-carton", "board", totalBoardArea, "m2", { ...baseParameters, boardType: explicitBoardType, boardTypeSource: "explicit" }, 0.93, true, ["board-type:explicit", "openings:not-deducted"]);
        }
        else if (wetFaces > 0) {
            const greenArea = faceArea * wetFaces; // stratul exterior de pe fiecare față umedă
            const standardArea = Math.max(0, totalBoardArea - greenArea);
            push(candidate, "PART-BOARD-H2", "Placă gips-carton rezistentă la umiditate (verde/H2)", "Plăci gips-carton", "board", greenArea, "m2", { ...baseParameters, boardType: "H2", wetFaces, boardTypeSource: "wet-room-adjacency" }, 0.8, true, ["board-type:wet-room-inference", "openings:not-deducted"]);
            if (standardArea > 0.001) {
                push(candidate, "PART-BOARD-A", "Placă gips-carton standard", "Plăci gips-carton", "board", standardArea, "m2", { ...baseParameters, boardType: "A", wetFaces, boardTypeSource: "system-default" }, 0.82, true, ["board-type:remaining-layers", "openings:not-deducted"]);
            }
        }
        else {
            push(candidate, "PART-BOARD-A", "Placă gips-carton standard", "Plăci gips-carton", "board", totalBoardArea, "m2", { ...baseParameters, boardType: "A", boardTypeSource: config.assumed ? "generic-wall-assumption" : "system-default" }, config.assumed ? 0.7 : 0.86, true, [config.assumed ? "wall-system:assumed-single-board" : `wall-system:${system}`, "openings:not-deducted"]);
        }
        const spacingMm = typeof candidate.parameters.studSpacingMm === "number" ? candidate.parameters.studSpacingMm : 600;
        const studCountPerFrame = Math.ceil(candidate.lengthMm / spacingMm) + 1;
        const totalStudCount = studCountPerFrame * config.frames;
        const cwLengthM = totalStudCount * heightM;
        const uwLengthM = lengthM * 2 * config.frames;
        const profileWidth = typeof candidate.parameters.thicknessMm === "number" ? candidate.parameters.thicknessMm : undefined;
        push(candidate, "PART-CW", "Profil montant CW", "Profile", "metal-profile", cwLengthM, "m", {
            ...(system ? { system } : {}),
            heightMm,
            studSpacingMm: spacingMm,
            studCount: totalStudCount,
            frameCount: config.frames,
            ...(profileWidth ? { wallThicknessMm: profileWidth } : {}),
            spacingSource: candidate.parameters.studSpacingMm ? "explicit" : "default-review",
        }, candidate.parameters.studSpacingMm ? 0.9 : 0.76, !candidate.parameters.studSpacingMm || config.assumed, [candidate.parameters.studSpacingMm ? "stud-spacing:explicit" : "stud-spacing:600mm-default"]);
        push(candidate, "PART-UW", "Profil ghidaj UW", "Profile", "metal-profile", uwLengthM, "m", {
            ...(system ? { system } : {}),
            trackRuns: 2 * config.frames,
            frameCount: config.frames,
            ...(profileWidth ? { wallThicknessMm: profileWidth } : {}),
        }, config.assumed ? 0.74 : 0.9, config.assumed, [config.assumed ? "frame-count:assumed" : `frame-count:${config.frames}`]);
        if (candidate.parameters.insulation === true) {
            const insulationArea = faceArea * config.frames;
            push(candidate, "PART-IZ", "Vată minerală / izolație în perete", "Izolații", "insulation", insulationArea, "m2", {
                ...(system ? { system } : {}),
                frameCount: config.frames,
                ...(typeof candidate.parameters.insulationThicknessMm === "number" ? { thicknessMm: candidate.parameters.insulationThicknessMm } : {}),
            }, 0.9, config.frames > 1, ["insulation:explicit-near-wall"]);
        }
    }
    return { items: output, nextIndex: itemIndex };
};
const pointDedupKey = (entity, code) => {
    const parentId = entity.metadata.parentBlockId;
    if (typeof parentId === "string" && parentId)
        return `${code}|BLOCK:${parentId}`;
    const position = entityPosition(entity);
    return `${code}|${Math.round(position.x / 250)}:${Math.round(position.y / 250)}`;
};
const TOPOLOGY_FITTING_CODES = new Set([
    "FIR-ELB", "FIR-TEE", "FIR-Y", "FIR-RED", "FIR-CROSS",
    "SAN-ELB", "SAN-TEE", "SAN-Y", "SAN-RED", "SAN-CROSS",
    "TH-ELB", "TH-TEE", "TH-Y", "TH-RED", "TH-CROSS",
]);
const isTopologyInferredFitting = (item) => TOPOLOGY_FITTING_CODES.has(item.code) &&
    item.evidence.includes("fitting-inference:network-topology");
const fittingNodeFamily = (code) => {
    if (/(?:^|-)(?:ELB)$/.test(code))
        return "elbow";
    if (/(?:^|-)(?:TEE|Y)$/.test(code))
        return "branch";
    if (/(?:^|-)(?:CROSS)$/.test(code))
        return "cross";
    if (/(?:^|-)(?:RED)$/.test(code))
        return "reducer";
    return undefined;
};
const fittingConflictRank = (item) => {
    const family = fittingNodeFamily(item.code);
    const sourceRank = item.evidence.some((evidence) => evidence.includes("source:explicit-block"))
        ? 100
        : item.evidence.some((evidence) => evidence.includes("source:text"))
            ? 80
            : 60;
    const familyRank = family === "cross" ? 40 : family === "branch" ? 30 : family === "elbow" ? 20 : 10;
    return sourceRank + familyRank + item.confidence;
};
const sameFittingNode = (first, second, toleranceMm = 120) => first.discipline === second.discipline &&
    first.x !== undefined &&
    first.y !== undefined &&
    second.x !== undefined &&
    second.y !== undefined &&
    Math.hypot(first.x - second.x, first.y - second.y) <= toleranceMm;
const reconcileTopologyFittingPriority = (items) => {
    const topology = items.filter(isTopologyInferredFitting);
    const explicit = items.filter((item) => TOPOLOGY_FITTING_CODES.has(item.code) && !isTopologyInferredFitting(item));
    /*
     * 2.3.8.3 — regula centrală, fără dublări:
     *   degree 2 + 45/90 -> un singur COT;
     *   degree 3 + ramură 45 -> un singur Y;
     *   degree 3 + ramură 90 -> un singur TEU;
     *   degree 4 + două axe ortogonale -> o singură CRUCE;
     *   linie dreaptă + DN diferit -> o singură REDUCȚIE.
     *
     * Geometria rețelei este autoritatea pentru FAMILIA piesei atunci când nodul
     * este demonstrat. Un bloc/text explicit confirmă și completează DN/material,
     * dar NU are voie să transforme un Y de 45° într-un teu sau invers.
     */
    // Mai întâi deduplicăm eventualele rezultate topologice duplicate pe același nod.
    const topologyKept = [];
    for (const item of [...topology].sort((a, b) => b.confidence - a.confidence)) {
        const nodeKey = typeof item.parameters.topologyNodeKey === "string"
            ? item.parameters.topologyNodeKey
            : undefined;
        const conflict = topologyKept.find((candidate) => {
            const candidateKey = typeof candidate.parameters.topologyNodeKey === "string"
                ? candidate.parameters.topologyNodeKey
                : undefined;
            return candidate.discipline === item.discipline && ((nodeKey && candidateKey && nodeKey === candidateKey) || sameFittingNode(candidate, item, 60));
        });
        if (!conflict) {
            topologyKept.push(item);
            continue;
        }
        conflict.sourceIds = [...new Set([...conflict.sourceIds, ...item.sourceIds])];
        conflict.evidence = [...new Set([
                ...conflict.evidence,
                "fitting-exclusivity:one-physical-node-one-fitting",
                `duplicate-topology-fitting-suppressed:${item.code}`,
            ])];
        if (conflict.code !== item.code) {
            conflict.reviewRequired = true;
            conflict.status = "unresolved";
            conflict.parameters = {
                ...conflict.parameters,
                topologyConflictSuppressed: item.code,
            };
        }
    }
    const consumedExplicit = new Set();
    // Dacă există geometrie demonstrată în nod, ea decide familia piesei.
    for (const inferred of topologyKept) {
        const nearbyExplicit = explicit
            .filter((candidate) => sameFittingNode(candidate, inferred, 120))
            .sort((a, b) => fittingConflictRank(b) - fittingConflictRank(a));
        if (nearbyExplicit.length === 0)
            continue;
        for (const declared of nearbyExplicit) {
            consumedExplicit.add(declared);
            inferred.sourceIds = [...new Set([...inferred.sourceIds, ...declared.sourceIds])];
            inferred.evidence = [...new Set([
                    ...inferred.evidence,
                    ...(declared.evidence ?? []),
                    "fitting-reconciliation:geometry-authoritative",
                    "fitting-exclusivity:one-physical-node-one-fitting",
                ])];
            // Parametrii explici completează specificația, fără a suprascrie geometria.
            const protectedKeys = new Set([
                "branchAngle", "angle", "connectedBranches", "topologyNodeKey",
                "inferenceSource", "virtualSplit",
            ]);
            const merged = { ...inferred.parameters };
            for (const [key, value] of Object.entries(declared.parameters ?? {})) {
                if (!protectedKeys.has(key) && value !== undefined)
                    merged[key] = value;
            }
            inferred.parameters = merged;
            if (declared.code === inferred.code) {
                inferred.evidence.push(`explicit-confirms-topology:${declared.code}`);
                inferred.confidence = Math.max(inferred.confidence, declared.confidence);
            }
            else {
                // Exemplu critic: TEU desenat/textual la un nod geometric de 45° => Y 45°,
                // nu "teu care câștigă". Conflictul rămâne vizibil pentru verificare.
                inferred.evidence.push(`explicit-geometry-conflict:${declared.code}->${inferred.code}`);
                inferred.parameters = {
                    ...inferred.parameters,
                    explicitDeclaredCode: declared.code,
                    geometryResolvedCode: inferred.code,
                };
                inferred.reviewRequired = true;
                inferred.status = "unresolved";
            }
        }
    }
    // Piese explicite fără nod geometric demonstrabil: păstrăm familia declarată,
    // dar un COT fără 45°/90° rămâne doar în review și nu intră în BOM final.
    const explicitStandalone = [];
    for (const item of explicit
        .filter((candidate) => !consumedExplicit.has(candidate))
        .sort((a, b) => fittingConflictRank(b) - fittingConflictRank(a))) {
        const conflict = explicitStandalone.find((candidate) => sameFittingNode(candidate, item, 60));
        if (conflict) {
            conflict.sourceIds = [...new Set([...conflict.sourceIds, ...item.sourceIds])];
            conflict.evidence = [...new Set([
                    ...conflict.evidence,
                    "fitting-exclusivity:one-physical-node-one-fitting",
                    `explicit-fitting-suppressed:${item.code}`,
                ])];
            if (conflict.code !== item.code) {
                conflict.reviewRequired = true;
                conflict.status = "unresolved";
            }
            continue;
        }
        if (item.code.endsWith("-ELB") && item.parameters.angle !== 45 && item.parameters.angle !== 90) {
            item.parameters = {
                ...item.parameters,
                excludeFromBom: true,
                angleStatus: "needs-review",
            };
            item.reviewRequired = true;
            item.status = "unresolved";
            item.evidence = [...new Set([
                    ...item.evidence,
                    "fitting-angle-required:45-or-90",
                    "bom-excluded:ambiguous-elbow-angle",
                ])];
        }
        explicitStandalone.push(item);
    }
    const nonFittings = items.filter((item) => !TOPOLOGY_FITTING_CODES.has(item.code));
    return [...nonFittings, ...topologyKept, ...explicitStandalone];
};
const subtypeAllowed = (rule, context, ownSearch) => {
    if (context.confidence < 0.58)
        return true;
    if (rule.discipline !== context.primary) {
        /*
         * FIX 3.6.21 - o planșă poate conține conținut legitim din mai multe
         * discipline (fundal XREF comun, coloană de hidranți pe un plan de
         * canalizare, etc.), iar disciplina "principală" detectată automat
         * pentru întreaga planșă poate fi pur și simplu greșită. Înainte nu
         * era admisă NICIO regulă dintr-o altă disciplină, ceea ce arunca
         * tăcut tot conținutul real atunci când planșa era clasificată
         * greșit. Acum o regulă dintr-o disciplină secundară este admisă
         * doar dacă entitatea are ea însăși o dovadă puternică și directă
         * (layer/text/lineType) pentru disciplina ei, ȘI regula specifică
         * se potrivește - nu se relaxează nimic altceva.
         */
        const strongOwnEvidence = STRONG_LAYER_BY_DISCIPLINE[rule.discipline]?.test?.(ownSearch) ?? false;
        if (!strongOwnEvidence)
            return false;
        return ruleMatches(rule, ownSearch);
    }
    if (context.primary === "sanitary") {
        if (context.sanitaryMode === "water") {
            if (rule.code === "SAN-CM" || rule.code === "SAN-PL") {
                return ruleMatches(rule, ownSearch);
            }
        }
        if (context.sanitaryMode === "drainage") {
            if (["SAN-AR", "SAN-AC", "SAN-RAC"].includes(rule.code)) {
                return ruleMatches(rule, ownSearch);
            }
        }
    }
    if (context.primary === "fire") {
        if (context.fireMode === "sprinkler" && rule.code === "FIR-HI-PIPE") {
            return ruleMatches(rule, ownSearch);
        }
        if (context.fireMode === "hydrant" && rule.code === "FIR-SPK-PIPE") {
            return ruleMatches(rule, ownSearch);
        }
    }
    return true;
};
const fallbackLinearRule = (context, ownSearch) => {
    if (context.confidence < 0.58)
        return undefined;
    const pick = (code) => ALL_LINEAR_RULES.find((rule) => rule.code === code);
    if (context.primary === "thermal") {
        if (!/(?:TERM|INCALZ|PARDO|UFH|PE[ _-]*XA|PEX|RADIAT|AGENT[ _-]*TERMIC|(?:^|[ _-])IT(?:[ _-]|$))/i.test(ownSearch))
            return undefined;
        if (/PARDO|UFH|PE[ _-]*XA|PEX/i.test(ownSearch))
            return pick("TH-IPAT");
        if (/RETUR|(?:^|[ _-])RET(?:[ _-]|$)/i.test(ownSearch))
            return pick("TH-RET");
        if (/\bTUR\b|SUPPLY/i.test(ownSearch))
            return pick("TH-TUR");
        return pick("TH-PIPE");
    }
    if (context.primary === "sanitary") {
        if (!/(?:SANIT|CANAL|PLUV|MENAJ|APA|WATER|DRAIN|SEWER|PVC|PPR|PEHD|HDPE|PE[ _-]*XA|(?:^|[ _-])I[SC](?:[ _-]|$))/i.test(ownSearch))
            return undefined;
        if (/PLUV|RAIN|STORM/i.test(ownSearch))
            return pick("SAN-PL");
        if (context.sanitaryMode === "drainage" || /CANAL|MENAJ|DRAIN|SEWER|WASTE/i.test(ownSearch))
            return pick("SAN-CM");
        if (/RECIRC|\bRAC\b|HWR/i.test(ownSearch))
            return pick("SAN-RAC");
        if (/APA[ _-]*CALD|\bACM\b|HOT[ _-]*WATER|\bDHW\b/i.test(ownSearch))
            return pick("SAN-AC");
        if (/APA[ _-]*RECE|COLD[ _-]*WATER|(?:^|[ _-])AR(?:[ _-]|$)/i.test(ownSearch))
            return pick("SAN-AR");
        return pick("SAN-PIPE");
    }
    if (context.primary === "electrical") {
        if (!/(?:ELECTR|ILUM|PRIZ|CABL|CABLE|CURENT|FORTA|IMPAMANT|ECHIPOT|JGHEAB|(?:^|[ _-])JGH(?:[ _-]|$)|PAT[ _-]*CAB|IDSAI|IDAMC|CCTV|(?:^|[ _-])IE(?:[ _-]|$))/i.test(ownSearch))
            return undefined;
        if (/IMPAMANT|ECHIPOT|GROUND|EARTH|IPT/i.test(ownSearch))
            return pick("EL-PE");
        if (/JGHEAB|(?:^|[ _-])JGH(?:[ _-]|$)|PAT[ _-]*CAB|CABLE[ _-]*TRAY|CABLOFIL/i.test(ownSearch))
            return pick("EL-JG");
        if (/COPEX|CONDUIT|TUB[ _-]*(?:ELECTR|PROTECT)/i.test(ownSearch))
            return pick("EL-TUB");
        return pick("EL-CAB");
    }
    if (context.primary === "fire") {
        if (!/(?:STINGERE|SPRINK|SPK|HIDRANT|HIDR|HYDRANT|FIRE|PSI|(?:^|[ _-])HI(?:[ _-]|$)|(?:^|[ _-])ISI(?:[ _-]|$))/i.test(ownSearch))
            return undefined;
        // Clasificarea locală are prioritate. Modul global al planșei este doar fallback
        // pentru layere generic-fire; astfel planurile mixte SPK + HI nu sunt forțate
        // într-o singură familie.
        if (/SPRINK|(?:^|[^A-Z0-9])SPK(?:[A-Z0-9@]{0,2})?(?:$|[^A-Z0-9])/i.test(ownSearch))
            return pick("FIR-SPK-PIPE");
        if (/HIDRANT|HIDR|HYDRANT|(?:^|[ _-])HI(?:[ _-]|$)/i.test(ownSearch))
            return pick("FIR-HI-PIPE");
        if (context.fireMode === "sprinkler")
            return pick("FIR-SPK-PIPE");
        if (context.fireMode === "hydrant")
            return pick("FIR-HI-PIPE");
        return pick("FIR-PIPE");
    }
    if (context.primary === "partition") {
        if (!/(?:RIGIPS|GIPSCARTON|DRYWALL|COMPARTIMENT|PARTITION|W11[12356])/i.test(ownSearch))
            return undefined;
        for (const code of ["PART-W111", "PART-W112", "PART-W113", "PART-W115", "PART-W116"]) {
            const rule = pick(code);
            if (rule && ruleMatches(rule, ownSearch))
                return rule;
        }
        return pick("PART-WALL");
    }
    return undefined;
};
export class MultiDisciplineTakeoffBuilder {
    disciplineClassifier = new DrawingDisciplineClassifier();
    spatialScopeBuilder = new TakeoffSpatialScopeBuilder();
    build(entities, options = {}) {
        const context = options.context ?? this.disciplineClassifier.classify(options.drawingName ?? "drawing.dwg", entities);
        /*
         * FIX 3.6.21 - o planșă reală poate avea disciplina principală greșit
         * detectată (de exemplu un plan de canalizare care conține și o coloană
         * de hidranți de rezervă ajunge clasificat "incendiu"), iar înainte
         * de acest fix asta arunca tăcut 100% din conductele sanitare reale.
         * Traseele sanitare cu cod explicit (CM/CB/VM/CD/CP/CT) sau cu dovadă
         * proprie puternică de layer rămân active chiar dacă sanitatea nu a
         * câștigat votul planșei - pragul este intenționat mic (un singur
         * indiciu puternic de nume de fișier/layer este suficient).
         */
        const sanitaryActive = context.primary === "sanitary" || (context.scores?.sanitary ?? 0) >= 10;
        const scope = this.spatialScopeBuilder.build(entities);
        const allTexts = entities
            .filter((entity) => entity.type === "text")
            .map((entity) => ({ entity, text: entitySearchText(entity), position: entityPosition(entity) }));
        const allLinearEntities = entities.filter((entity) => (entity.type === "line" || entity.type === "polyline" || entity.type === "arc") &&
            entity.points.length >= 2);
        const sanitaryDirectIds = sanitaryActive
            ? sanitaryDirectRouteEntityIds(allLinearEntities)
            : new Set();
        const texts = allTexts
            .filter((candidate) => !isTakeoffReferenceEntity(candidate.entity) &&
            (scope.contains(candidate.entity) || sanitaryActive));
        const linearEntities = allLinearEntities.filter((entity) => {
            if (isTakeoffReferenceEntity(entity))
                return false;
            if (sanitaryActive && excludedCloudBlockRouteGeometry(entity))
                return false;
            const autoCadCandidate = sanitaryActive &&
                typeof entity.metadata.source === "string" &&
                entity.metadata.source.toLowerCase() === "autocad-core-console";
            // AutoCAD Bridge 2.3.7.2 already sends a bounded analytical candidate
            // stream (route-coded, coloured or complex-linetype geometry). Do not
            // crop that stream again with the generic plan-scope detector: short
            // continuous connector stubs frequently sit just outside the inferred
            // region but are required for graph propagation from CM/CB/VM/CD seeds.
            return scope.contains(entity) || sanitaryDirectIds.has(entity.id) || autoCadCandidate;
        });
        const circles = entities.filter((entity) => (entity.type === "circle" || entity.metadata.originalCircle === true) &&
            !isTakeoffReferenceEntity(entity) &&
            (scope.contains(entity) || sanitaryActive));
        const sanitaryLegendRoutes = sanitaryActive
            ? buildSanitaryLegendRoutes(options.legendEntries ?? [], allTexts, allLinearEntities)
            : [];
        const sanitaryLegendStyles = sanitaryActive
            ? buildSanitaryLegendStyles(sanitaryLegendRoutes, allLinearEntities)
            : [];
        const sanitarySpecOwnership = sanitaryActive
            ? buildSanitarySpecOwnership(texts, allLinearEntities)
            : new Map();
        const acceptedDirectSanitaryEntities = sanitaryActive
            ? linearEntities.filter((entity) => sanitaryDirectIds.has(entity.id))
            : [];
        const acceptedDirectSanitaryLengthMm = acceptedDirectSanitaryEntities.reduce((sum, entity) => sum + entityLengthMm(entity), 0);
        const exactAutoCadSanitaryMode = sanitaryActive &&
            acceptedDirectSanitaryEntities.length >= 5 &&
            acceptedDirectSanitaryLengthMm >= 3000;
        const fireLegendRoutes = context.primary === "fire"
            ? buildFireLegendRoutes(options.legendEntries ?? [])
            : [];
        const linearCandidates = [];
        for (const entity of linearEntities) {
            // Closed sanitary polylines are commonly zones/outlines, not pipe runs.
            // Keep them only when a direct sanitary route code is encoded in the entity.
            const rawDirectSanitaryCode = directSanitaryRouteCode(entity);
            const directSanitaryCode = rawDirectSanitaryCode && sanitaryDirectIds.has(entity.id)
                ? rawDirectSanitaryCode
                : undefined;
            // Route-coded legend/table strokes are reference geometry, not installed
            // pipe. Keep their style for legend decoding, but never count them.
            if (sanitaryActive && rawDirectSanitaryCode && !directSanitaryCode) {
                continue;
            }
            if (sanitaryActive &&
                entity.type === "polyline" &&
                entity.metadata.closed === true &&
                !directSanitaryCode) {
                continue;
            }
            const search = entitySearchText(entity);
            const ownLayer = compact(entity.layer);
            // Calculation/catchment geometry for rainwater design often contains
            // the word PLUVIAL in the layer name but is not an installed pipe.
            // Only an explicit CM/CB/VM/CT/CP route code is allowed to override
            // this guard. This prevents layers such as d50-pluviale_debite3 from
            // becoming hundreds of metres of false SAN-PL takeoff.
            const sanitaryCalculationReference = sanitaryActive &&
                !directSanitaryCode &&
                /(?:D50.*PLUV|PLUV.*DEBIT|DEBIT.*PLUV|PLUV.*CALCUL|CALCUL.*PLUV|CATCHMENT|BASIN.*PLUV)/i.test(ownLayer);
            if (sanitaryCalculationReference)
                continue;
            const strongPrimaryLayer = STRONG_LAYER_BY_DISCIPLINE[context.primary === "hvac" ? "sanitary" : context.primary]?.test?.(ownLayer) ?? false;
            const nearby = nearestText(entity, texts);
            const proposedSanitaryLegendMatch = !exactAutoCadSanitaryMode || Boolean(directSanitaryCode)
                ? findSanitaryLegendMatch(entity, sanitaryLegendRoutes, texts, sanitaryLegendStyles)
                : undefined;
            const sanitaryLegendMatch = proposedSanitaryLegendMatch && !hasParallelMate(entity, proposedSanitaryLegendMatch.anchor, linearEntities)
                ? proposedSanitaryLegendMatch
                : undefined;
            const proposedFireLegendMatch = findFireLegendMatch(entity, fireLegendRoutes, texts);
            const fireParallelMate = context.primary === "fire"
                ? findParallelMate(entity, proposedFireLegendMatch?.anchor, linearEntities)
                : undefined;
            const isFireDoubleLine = Boolean(fireParallelMate);
            // Pentru conducte de incendiu reprezentate prin două limite paralele,
            // procesăm o singură dată perechea și folosim lungimea medie a limitelor.
            // Astfel BOM-ul nu dublează metrajul.
            if (fireParallelMate && entity.id.localeCompare(fireParallelMate.entity.id) > 0)
                continue;
            const fireLegendMatch = proposedFireLegendMatch;
            const localFireHint = context.primary === "fire"
                ? findNearbyFireNetworkHint(entity, texts)
                : undefined;
            // A real sanitary DWG may lose the complex-linetype text during decoding, but
            // the route still terminates in the project convention: a circle containing
            // pipe material + nominal size. Use that strong endpoint annotation as a seed
            // only when both material and DN are resolved, and never collapse a double-line pair.
            const sanitaryEndpointProbe = sanitaryActive
                ? findEndpointPipeSpec(entity, circles, texts)
                : undefined;
            const strongSanitaryEndpoint = sanitaryEndpointProbe?.DN !== undefined && Boolean(sanitaryEndpointProbe.material);
            const endpointHasParallelMate = strongSanitaryEndpoint && sanitaryEndpointProbe
                ? hasParallelMate(entity, circleLikeCenter(sanitaryEndpointProbe.circle), linearEntities)
                : false;
            const sanitaryEndpointRule = strongSanitaryEndpoint && !endpointHasParallelMate
                ? ALL_LINEAR_RULES.find((candidate) => candidate.code === "SAN-PIPE")
                : undefined;
            let rule = sanitaryLegendMatch?.route.rule ?? sanitaryEndpointRule ?? fireLegendMatch?.route.rule ?? localFireHint?.rule ?? ALL_LINEAR_RULES.find((candidate) => {
                if (!subtypeAllowed(candidate, context, search))
                    return false;
                if (!ruleMatches(candidate, search))
                    return false;
                const strongLayer = STRONG_LAYER_BY_DISCIPLINE[candidate.discipline].test(ownLayer);
                return strongLayer || ruleMatches(candidate, ownLayer) || context.primary === candidate.discipline;
            });
            if (!rule)
                rule = fallbackLinearRule(context, search);
            const explicitRouteMatch = Boolean(sanitaryLegendMatch ?? fireLegendMatch ?? sanitaryEndpointRule);
            if (!rule || (!subtypeAllowed(rule, context, search) && !explicitRouteMatch))
                continue;
            const ownLengthMm = entityLengthMm(entity);
            const mateLengthMm = fireParallelMate ? entityLengthMm(fireParallelMate.entity) : undefined;
            const lengthMm = mateLengthMm !== undefined
                ? (ownLengthMm + mateLengthMm) / 2
                : ownLengthMm;
            const trustedDirectSanitarySegment = sanitaryActive && Boolean(directSanitaryCode);
            if (lengthMm < 100 && !trustedDirectSanitarySegment)
                continue;
            /*
             * Parametrii nu mai sunt luați din orice text aflat la 1.8 m.
             * Un text vecin este folosit numai dacă descrie aceeași subfamilie.
             * Aceasta elimină cazul real IT03: DN65 din tabelul de izolații
             * atribuit greșit unui circuit PE-Xa de pardoseală.
             */
            const safeNearby = nearby && ruleMatches(rule, nearby.text) && !isTakeoffReferenceEntity(nearby.entity)
                ? nearby.text
                : "";
            const parameterText = compact(`${search} ${safeNearby}`);
            const parameters = {};
            const nominalSize = parseNominalSize(parameterText);
            if (nominalSize !== undefined)
                parameters.DN = nominalSize;
            const material = parseMaterial(parameterText);
            if (material)
                parameters.material = material;
            let endpointPipeSpec;
            let nearbySanitaryPipeSpec;
            if (sanitaryLegendMatch || sanitaryEndpointRule) {
                if (sanitaryLegendMatch) {
                    parameters.legendCode = sanitaryLegendMatch.route.code;
                    parameters.networkType = sanitaryLegendMatch.route.description;
                    parameters.classificationSource = `sanitary:${sanitaryLegendMatch.source}`;
                }
                else {
                    parameters.networkType = "Traseu sanitar identificat din bulina terminală";
                    parameters.classificationSource = "sanitary:endpoint-spec";
                }
                endpointPipeSpec = sanitaryEndpointProbe;
                nearbySanitaryPipeSpec = endpointPipeSpec
                    ? undefined
                    : findNearbySanitaryPipeSpec(entity, texts, sanitaryLegendMatch?.route.code, linearEntities, sanitarySpecOwnership);
                const sanitarySpec = endpointPipeSpec ?? nearbySanitaryPipeSpec;
                if (sanitarySpec?.DN !== undefined)
                    parameters.DN = sanitarySpec.DN;
                if (sanitarySpec?.material)
                    parameters.material = sanitarySpec.material;
                if (nearbySanitaryPipeSpec) {
                    parameters.specTextId = nearbySanitaryPipeSpec.entity.id;
                    if (nearbySanitaryPipeSpec.distanceMm !== undefined) {
                        parameters.specDistanceMm = Number(nearbySanitaryPipeSpec.distanceMm.toFixed(1));
                    }
                }
                parameters.representation = "single-line";
                parameters.dimensionSource = endpointPipeSpec
                    ? "endpoint-circle"
                    : nearbySanitaryPipeSpec
                        ? "nearby-sanitary-text"
                        : "unresolved";
                parameters.specStatus = parameters.DN !== undefined && parameters.material !== undefined
                    ? "resolved"
                    : "needs-review";
            }
            let nearbyFirePipeSpec;
            if (fireLegendMatch) {
                parameters.legendCode = fireLegendMatch.route.code;
                parameters.networkType = fireLegendMatch.route.description;
                const legendMaterial = parseMaterial(fireLegendMatch.route.description);
                if (legendMaterial && !parameters.material)
                    parameters.material = legendMaterial;
            }
            if (rule.discipline === "fire") {
                nearbyFirePipeSpec = findNearbyFirePipeSpec(entity, texts, rule, fireLegendMatch);
                if (nearbyFirePipeSpec?.DN !== undefined)
                    parameters.DN = nearbyFirePipeSpec.DN;
                if (nearbyFirePipeSpec?.material)
                    parameters.material = nearbyFirePipeSpec.material;
                parameters.representation = isFireDoubleLine ? "double-line" : "single-line";
                parameters.classificationSource = fireLegendMatch
                    ? `legend:${fireLegendMatch.source}`
                    : localFireHint
                        ? "nearby-network-text"
                        : ruleMatches(rule, search)
                            ? "entity"
                            : "sheet-fallback";
                parameters.dimensionSource = nearbyFirePipeSpec
                    ? "nearby-fire-text"
                    : (nominalSize !== undefined || material)
                        ? "entity"
                        : "unresolved";
                if (parameters.DN === undefined || parameters.material === undefined) {
                    parameters.specStatus = "needs-review";
                    parameters.missingSpec = [
                        ...(parameters.DN === undefined ? ["DN"] : []),
                        ...(parameters.material === undefined ? ["material"] : []),
                    ].join("+");
                }
                else {
                    parameters.specStatus = "resolved";
                }
            }
            if (rule.discipline === "electrical") {
                Object.assign(parameters, parseCable(parameterText));
                if (rule.code === "EL-JG")
                    Object.assign(parameters, parseRectSize(parameterText));
            }
            if (rule.discipline === "partition") {
                const partitionSpec = nearestPartitionSpecText(entity, texts);
                Object.assign(parameters, parsePartition(compact(`${parameterText} ${partitionSpec?.text ?? ""}`)));
                if (partitionSpec) {
                    parameters.partitionSpecSource = partitionSpec.entity.id;
                    parameters.partitionSpecDistanceMm = Number(partitionSpec.distance.toFixed(1));
                }
                const wet = partitionWetFaces(entity, texts);
                if (wet.wetFaces > 0) {
                    parameters.adjacentWetFaces = wet.wetFaces;
                    parameters.wetAreaInference = true;
                }
            }
            if (rule.discipline === "fire") {
                Object.assign(parameters, parseFireComponentParameters(parameterText));
            }
            const strongLayer = STRONG_LAYER_BY_DISCIPLINE[rule.discipline].test(ownLayer);
            const subtypeFromLayer = ruleMatches(rule, ownLayer);
            const contextMatch = context.primary === rule.discipline && context.confidence >= 0.58;
            const genericConfidence = subtypeFromLayer ? 0.92 : strongLayer ? 0.84 : contextMatch ? 0.72 : 0.62;
            const activeLegendMatch = sanitaryLegendMatch ?? fireLegendMatch;
            const legendConfidence = activeLegendMatch
                ? activeLegendMatch.source === "linetype"
                    ? 0.96
                    : activeLegendMatch.source === "layer"
                        ? 0.93
                        : 0.9
                : undefined;
            const localFireConfidence = localFireHint && rule.discipline === "fire" ? 0.89 : undefined;
            const sanitaryEndpointConfidence = sanitaryEndpointRule && !sanitaryLegendMatch ? 0.94 : undefined;
            const confidence = Number(Math.min(0.98, (legendConfidence ?? sanitaryEndpointConfidence ?? localFireConfidence ?? genericConfidence) + (endpointPipeSpec || nearbySanitaryPipeSpec || nearbyFirePipeSpec ? 0.01 : 0)).toFixed(2));
            linearCandidates.push({
                entity,
                rule,
                lengthMm,
                parameters,
                confidence,
                sourceIds: [
                    entity.id,
                    ...(fireParallelMate ? [fireParallelMate.entity.id] : []),
                    ...(localFireHint ? [localFireHint.entity.id] : []),
                    ...(endpointPipeSpec ? [endpointPipeSpec.circle.id] : []),
                    ...(nearbySanitaryPipeSpec ? [nearbySanitaryPipeSpec.entity.id] : []),
                    ...(nearbyFirePipeSpec ? [nearbyFirePipeSpec.entity.id] : []),
                    ...(sanitaryLegendMatch ? sanitaryLegendMatch.route.entry.sourceEntityIds : []),
                    ...(fireLegendMatch ? fireLegendMatch.route.entry.sourceEntityIds : []),
                ],
                evidence: [
                    `discipline:${rule.discipline}`,
                    `sheet:${context.primary}:${context.confidence}`,
                    `layer:${entity.layer}`,
                    `linear-length:${Math.round(lengthMm)}mm`,
                    ...(scope.enabled ? ["scope:main-plan"] : []),
                    ...(safeNearby ? [`associated-text:${safeNearby.slice(0, 180)}`] : []),
                    ...(strongPrimaryLayer ? ["primary-layer-context"] : []),
                    ...(sanitaryLegendMatch
                        ? [
                            `sanitary-single-line:${sanitaryLegendMatch.source}`,
                            `legend-code:${sanitaryLegendMatch.route.code}`,
                            `legend-description:${sanitaryLegendMatch.route.description}`,
                            `route-marker:${sanitaryLegendMatch.rawValue}`,
                        ]
                        : []),
                    ...(proposedSanitaryLegendMatch && !sanitaryLegendMatch
                        ? ["sanitary-single-line-skipped:parallel-pair"]
                        : []),
                    ...(sanitaryEndpointRule && !sanitaryLegendMatch
                        ? [
                            "sanitary-single-line:endpoint-spec",
                            "sanitary-route-seed:material+DN",
                        ]
                        : []),
                    ...(fireParallelMate
                        ? [
                            `fire-double-line:paired`,
                            `parallel-mate:${fireParallelMate.entity.id}`,
                            `centerline-length:average-boundaries`,
                        ]
                        : rule.discipline === "fire"
                            ? ["fire-representation:single-line"]
                            : []),
                    ...(localFireHint && !fireLegendMatch
                        ? [`fire-local-network:${localFireHint.text.slice(0, 180)}`]
                        : []),
                    ...(fireLegendMatch
                        ? [
                            `fire-route:${fireLegendMatch.source}`,
                            `legend-code:${fireLegendMatch.route.code}`,
                            `legend-description:${fireLegendMatch.route.description}`,
                            `route-marker:${fireLegendMatch.rawValue}`,
                        ]
                        : []),
                    ...(endpointPipeSpec
                        ? [
                            `endpoint-circle:${endpointPipeSpec.circle.id}`,
                            `endpoint-spec:${endpointPipeSpec.text.slice(0, 180)}`,
                        ]
                        : []),
                    ...(nearbySanitaryPipeSpec
                        ? [`sanitary-pipe-spec:${nearbySanitaryPipeSpec.text.slice(0, 180)}`]
                        : []),
                    ...(nearbyFirePipeSpec
                        ? [`fire-pipe-spec:${nearbyFirePipeSpec.text.slice(0, 180)}`]
                        : []),
                ],
            });
        }
        if (context.primary === "sanitary") {
            const propagated = propagateSanitarySingleLineNetworks(linearCandidates, linearEntities, circles, texts, sanitaryLegendRoutes, sanitarySpecOwnership);
            const upgradedEntityIds = new Set(propagated.map((candidate) => candidate.entity.id));
            for (let index = linearCandidates.length - 1; index >= 0; index--) {
                const candidate = linearCandidates[index];
                if (candidate &&
                    upgradedEntityIds.has(candidate.entity.id) &&
                    candidate.rule.discipline === "sanitary" &&
                    candidate.rule.code === "SAN-PIPE" &&
                    typeof candidate.parameters.legendCode !== "string") {
                    linearCandidates.splice(index, 1);
                }
            }
            linearCandidates.push(...propagated);
            if (exactAutoCadSanitaryMode) {
                // In an AutoCAD sheet where the physical routes already expose CM/CB/VM/CT
                // in their effective linetype, legend-style similarity must never create a
                // second fictitious route from architectural/context geometry.  Keep direct
                // routes plus genuinely connected-network continuations only.
                for (let index = linearCandidates.length - 1; index >= 0; index -= 1) {
                    const candidate = linearCandidates[index];
                    if (!candidate || candidate.rule.discipline !== "sanitary")
                        continue;
                    const directCode = directSanitaryRouteCode(candidate.entity);
                    const connectedNetwork = candidate.parameters.classificationSource === "sanitary:connected-network";
                    if (!directCode && !connectedNetwork && candidate.parameters.representation === "single-line") {
                        linearCandidates.splice(index, 1);
                    }
                }
                applyExactSanitaryRouteTextTrace(linearCandidates, texts, sanitarySpecOwnership, sanitaryLegendRoutes);
            }
            // If every explicit specification found for one route code agrees, use it
            // as a route-level default for remaining unlabeled pieces. This is safe for
            // cases such as CB in the real IC03 plan, where every visible branch label
            // is PP50; mixed-size networks (e.g. CM) are never homogenized.
            const byRoute = new Map();
            for (const candidate of linearCandidates) {
                if (candidate.rule.discipline !== "sanitary")
                    continue;
                const code = typeof candidate.parameters.legendCode === "string"
                    ? candidate.parameters.legendCode.toUpperCase()
                    : "";
                if (!code)
                    continue;
                const bucket = byRoute.get(code) ?? [];
                bucket.push(candidate);
                byRoute.set(code, bucket);
            }
            const sanitarySpecEvidenceIds = new Set([
                ...texts.map((candidate) => candidate.entity.id),
                ...circles.map((circle) => circle.id),
            ]);
            for (const [code, bucket] of byRoute) {
                const explicitSpecs = new Map();
                for (const candidate of bucket) {
                    const material = typeof candidate.parameters.material === "string"
                        ? candidate.parameters.material
                        : undefined;
                    const DN = typeof candidate.parameters.DN === "number"
                        ? candidate.parameters.DN
                        : undefined;
                    if (material && DN !== undefined && candidate.parameters.dimensionSource !== "network-consensus") {
                        const key = `${material}|${DN}`;
                        const spec = explicitSpecs.get(key) ?? { material, DN, evidenceIds: new Set() };
                        for (const sourceId of candidate.sourceIds) {
                            if (sanitarySpecEvidenceIds.has(sourceId))
                                spec.evidenceIds.add(sourceId);
                        }
                        explicitSpecs.set(key, spec);
                    }
                }
                // Exact Trace deliberately does NOT propagate one label across an entire
                // route. A line receives DN/material only from text/circle evidence that can
                // be tied geometrically to that line. This prevents a PP50 note from
                // silently sizing every CB/VM segment in the drawing.
                if (true)
                    continue;
                if (explicitSpecs.size !== 1)
                    continue;
                const [spec] = explicitSpecs.values();
                if (!spec || spec.evidenceIds.size < 3)
                    continue;
                for (const candidate of bucket) {
                    if (candidate.parameters.material !== undefined || candidate.parameters.DN !== undefined)
                        continue;
                    candidate.parameters.material = spec.material;
                    candidate.parameters.DN = spec.DN;
                    candidate.parameters.dimensionSource = "network-consensus";
                    candidate.parameters.specStatus = "resolved";
                    candidate.evidence.push(`sanitary-network-consensus:${code}:${spec.material}:DN${spec.DN}`);
                }
            }
        }
        const linearBySignature = new Map();
        for (const candidate of linearCandidates) {
            const key = linearSignature(candidate);
            const current = linearBySignature.get(key);
            if (!current || current.confidence < candidate.confidence)
                linearBySignature.set(key, candidate);
        }
        const items = [];
        let itemIndex = 1;
        for (const candidate of linearBySignature.values()) {
            const position = entityPosition(candidate.entity);
            const requiresSpecReview = ((candidate.rule.discipline === "fire" || candidate.rule.discipline === "sanitary") &&
                candidate.parameters.specStatus === "needs-review") ||
                (candidate.rule.discipline === "partition" &&
                    candidate.rule.kind === "partition-wall" &&
                    typeof candidate.parameters.heightMm !== "number");
            items.push({
                id: `DISC-L-${String(itemIndex++).padStart(5, "0")}`,
                discipline: candidate.rule.discipline,
                code: candidate.rule.code,
                label: candidate.rule.label,
                category: candidate.rule.category,
                kind: candidate.rule.kind,
                parameters: candidate.parameters,
                quantity: Number((candidate.lengthMm / 1000).toFixed(3)),
                unit: "m",
                lengthMm: candidate.lengthMm,
                layer: candidate.entity.layer,
                x: position.x,
                y: position.y,
                confidence: candidate.confidence,
                status: candidate.confidence >= 0.7 && !requiresSpecReview ? "resolved" : "unresolved",
                reviewRequired: candidate.confidence < 0.8 || requiresSpecReview,
                evidence: candidate.evidence,
                sourceIds: [...new Set(candidate.sourceIds)],
            });
        }
        if (context.primary === "fire") {
            const topology = buildFireTopologyItems([...linearBySignature.values()], itemIndex);
            items.push(...topology.items);
            itemIndex = topology.nextIndex;
        }
        if (context.primary === "sanitary" || context.primary === "thermal") {
            const topology = buildPipeTopologyItems([...linearBySignature.values()], itemIndex, context.primary);
            items.push(...topology.items);
            itemIndex = topology.nextIndex;
        }
        if (context.primary === "electrical") {
            const topology = buildCableTrayTopologyItems([...linearBySignature.values()], itemIndex);
            items.push(...topology.items);
            itemIndex = topology.nextIndex;
        }
        if (context.primary === "partition") {
            const partitionMaterials = buildPartitionDerivedItems([...linearBySignature.values()], itemIndex);
            items.push(...partitionMaterials.items);
            itemIndex = partitionMaterials.nextIndex;
        }
        const seenPoints = new Set();
        for (const entity of entities) {
            const explicitBlockName = compact(typeof entity.metadata.blockName === "string" ? entity.metadata.blockName : "");
            const primaryBlockScopeBypass = context.primary !== "hvac" &&
                explicitBlockName.length > 0 &&
                STRONG_LAYER_BY_DISCIPLINE[context.primary].test(compact(entity.layer));
            if ((!scope.contains(entity) && !primaryBlockScopeBypass) || isTakeoffReferenceEntity(entity))
                continue;
            const parentBlockName = compact(typeof entity.metadata.parentBlockName === "string" ? entity.metadata.parentBlockName : "");
            const hasExplicitBlock = entity.type === "block" || explicitBlockName.length > 0;
            const hasParentContext = parentBlockName.length > 0 || typeof entity.metadata.parentBlockId === "string";
            const isText = entity.type === "text";
            if (!hasExplicitBlock && !hasParentContext && !isText)
                continue;
            const search = entitySearchText(entity);
            const blockSearch = compact(`${explicitBlockName} ${parentBlockName}`);
            let rule = blockSearch
                ? ALL_POINT_RULES.find((candidate) => subtypeAllowed(candidate, context, blockSearch) && ruleMatches(candidate, blockSearch))
                : undefined;
            if (!rule) {
                rule = ALL_POINT_RULES.find((candidate) => subtypeAllowed(candidate, context, search) && ruleMatches(candidate, search));
            }
            if (!rule)
                continue;
            // Profilele, plăcile și izolația de compartimentare sunt calculate din
            // geometria peretelui (m / m²), nu numărate ca simboluri punctuale.
            if (rule.discipline === "partition" &&
                ["PART-CW", "PART-UW", "PART-PL", "PART-IZ"].includes(rule.code))
                continue;
            if (rule.code === "FIR-SPK" &&
                context.primary === "fire" &&
                context.fireSprinklerOrientation &&
                context.fireSprinklerOrientation !== "mixed") {
                const orientationCode = context.fireSprinklerOrientation === "upright"
                    ? "FIR-SPK-UP"
                    : context.fireSprinklerOrientation === "pendent"
                        ? "FIR-SPK-PEND"
                        : "FIR-SPK-SW";
                rule = ALL_POINT_RULES.find((candidate) => candidate.code === orientationCode) ?? rule;
            }
            /*
             * Normalizare explicită a pieselor după regula fizică cerută:
             * Y = 45°, Teu = 90°. Dacă denumirea și unghiul explicit se contrazic,
             * unghiul explicit decide familia piesei.
             */
            const fittingRuleBeforeAngleNormalization = rule;
            const explicitFittingAngle = parseExplicitFittingAngle(search);
            if (TOPOLOGY_FITTING_CODES.has(rule.code) && explicitFittingAngle !== undefined) {
                const prefix = rule.discipline === "sanitary" ? "SAN" : rule.discipline === "thermal" ? "TH" : rule.discipline === "fire" ? "FIR" : "";
                if (prefix && rule.code === `${prefix}-TEE` && explicitFittingAngle === 45) {
                    rule = ALL_POINT_RULES.find((candidate) => candidate.code === `${prefix}-Y`) ?? rule;
                }
                else if (prefix && rule.code === `${prefix}-Y` && explicitFittingAngle === 90) {
                    rule = ALL_POINT_RULES.find((candidate) => candidate.code === `${prefix}-TEE`) ?? rule;
                }
            }
            const ownLayer = compact(entity.layer);
            const strongLayer = STRONG_LAYER_BY_DISCIPLINE[rule.discipline].test(ownLayer);
            const explicitBlockMatch = explicitBlockName.length > 0 && (ruleMatches(rule, explicitBlockName) ||
                ruleMatches(fittingRuleBeforeAngleNormalization, explicitBlockName));
            const primaryContext = context.primary === rule.discipline && context.confidence >= 0.58;
            if (!strongLayer && !explicitBlockMatch && !primaryContext)
                continue;
            if (isText) {
                const textOnly = compact(typeof entity.metadata.text === "string" ? entity.metadata.text : "");
                if (!textOnly || !ruleMatches(rule, textOnly))
                    continue;
                /* Textul singur nu reprezintă o piesă dacă nu există layer/bloc tehnic. */
                if (!strongLayer && !explicitBlockMatch)
                    continue;
            }
            const key = pointDedupKey(entity, rule.code);
            if (seenPoints.has(key))
                continue;
            seenPoints.add(key);
            const position = entityPosition(entity);
            const parameters = {};
            const nominalSize = parseNominalSize(search);
            if (nominalSize !== undefined)
                parameters.DN = nominalSize;
            const material = parseMaterial(search);
            if (material)
                parameters.material = material;
            if (TOPOLOGY_FITTING_CODES.has(rule.code)) {
                if (rule.code.endsWith("-Y")) {
                    parameters.branchAngle = 45;
                    parameters.angleSource = explicitFittingAngle === 45 ? "explicit" : "family-rule";
                }
                else if (rule.code.endsWith("-TEE")) {
                    parameters.branchAngle = 90;
                    parameters.angleSource = explicitFittingAngle === 90 ? "explicit" : "family-rule";
                }
                else if (rule.code.endsWith("-ELB")) {
                    if (explicitFittingAngle === 45 || explicitFittingAngle === 90) {
                        parameters.angle = explicitFittingAngle;
                        parameters.angleSource = "explicit";
                    }
                    else {
                        parameters.angleStatus = "needs-review";
                    }
                }
            }
            if (rule.discipline === "electrical")
                Object.assign(parameters, parseCable(search), parseRectSize(search));
            if (rule.discipline === "partition")
                Object.assign(parameters, parsePartition(search));
            if (rule.discipline === "fire") {
                if (rule.code.startsWith("FIR-SPK")) {
                    Object.assign(parameters, parseSprinkler(search, context.fireSprinklerOrientation));
                }
                Object.assign(parameters, parseFireComponentParameters(search));
            }
            items.push({
                id: `DISC-P-${String(itemIndex++).padStart(5, "0")}`,
                discipline: rule.discipline,
                code: rule.code,
                label: rule.label,
                category: rule.category,
                kind: rule.kind,
                parameters,
                quantity: 1,
                unit: CATALOG_FAMILY_BY_CODE.get(rule.code)?.quantityUnit === "set" ? "set" : "buc",
                layer: entity.layer,
                x: position.x,
                y: position.y,
                confidence: explicitBlockMatch ? 0.94 : strongLayer ? 0.87 : 0.72,
                status: rule.code.endsWith("-ELB") && parameters.angleStatus === "needs-review" ? "unresolved" : "resolved",
                reviewRequired: !explicitBlockMatch || (rule.code.endsWith("-ELB") && parameters.angleStatus === "needs-review"),
                evidence: [
                    `discipline:${rule.discipline}`,
                    `sheet:${context.primary}:${context.confidence}`,
                    `source:${explicitBlockMatch ? "explicit-block" : isText ? "text" : "discipline-layer"}`,
                    `layer:${entity.layer}`,
                    ...(scope.enabled ? ["scope:main-plan"] : []),
                    ...(fittingRuleBeforeAngleNormalization.code !== rule.code
                        ? [`fitting-angle-normalized:${fittingRuleBeforeAngleNormalization.code}->${rule.code}`]
                        : []),
                    `match:${search.slice(0, 220)}`,
                ],
                sourceIds: [entity.id],
            });
        }
        const reconciledItems = reconcileTopologyFittingPriority(items);
        const groupedBom = new Map();
        const groupedLinearLengthMm = new Map();
        for (const item of reconciledItems) {
            if (item.parameters.excludeFromBom === true)
                continue;
            const nonPhysicalBomKeys = new Set([
                ...(item.discipline === "sanitary" && item.unit === "m"
                    ? ["classificationSource", "dimensionSource", "specStatus", "propagationHops", "specTextId", "specDistanceMm", "specTopologyDistanceMm", "specEvidenceCount"]
                    : []),
                ...(TOPOLOGY_FITTING_CODES.has(item.code)
                    ? [
                        "inferenceSource",
                        "connectedBranches",
                        "virtualSplit",
                        "topologyNodeKey",
                        "specStatus",
                        "angleSource",
                        "angleStatus",
                        "inferenceSuppressed",
                        "explicitConflictSuppressed",
                        "topologyConflictSuppressed",
                        "explicitDeclaredCode",
                        "geometryResolvedCode",
                        "excludeFromBom",
                    ]
                    : []),
            ]);
            const bomParameters = Object.entries(item.parameters).filter(([key]) => !nonPhysicalBomKeys.has(key));
            const parameterText = [...bomParameters]
                .sort(([firstKey], [secondKey]) => firstKey.localeCompare(secondKey))
                .map(([key, value]) => `${key}=${value}`)
                .join(", ");
            const key = [item.discipline, item.code, parameterText, item.unit].join("|");
            const current = groupedBom.get(key);
            if (current) {
                if (item.unit === "m" && typeof item.lengthMm === "number") {
                    const exactLengthMm = (groupedLinearLengthMm.get(key) ?? 0) + item.lengthMm;
                    groupedLinearLengthMm.set(key, exactLengthMm);
                    current.quantity = Number((exactLengthMm / 1000).toFixed(3));
                }
                else {
                    current.quantity = Number((current.quantity + item.quantity).toFixed(3));
                }
                current.sourceIds = [...new Set([...current.sourceIds, ...item.sourceIds])];
                current.confidence = Number(Math.min(current.confidence, item.confidence).toFixed(2));
                if (item.status === "unresolved")
                    current.status = "unresolved";
                continue;
            }
            if (item.unit === "m" && typeof item.lengthMm === "number") {
                groupedLinearLengthMm.set(key, item.lengthMm);
            }
            groupedBom.set(key, {
                id: "",
                category: item.discipline,
                discipline: item.discipline,
                code: item.code,
                description: item.label,
                parameters: parameterText,
                quantity: item.quantity,
                unit: item.unit,
                confidence: item.confidence,
                status: item.status,
                sourceIds: [...item.sourceIds],
                reviewItemIds: [],
            });
        }
        const bom = [...groupedBom.values()].map((line, index) => ({
            ...line,
            id: `BOM-DISC-${String(index + 1).padStart(5, "0")}`,
        }));
        const unresolved = reconciledItems
            .filter((item) => item.status === "unresolved")
            .map((item) => ({
            id: `UNRES:${item.id}`,
            category: "discipline",
            discipline: item.discipline,
            description: `${item.label}: clasificare/dimensiune necesită verificare.`,
            sourceIds: item.sourceIds,
        }));
        const counts = {
            sanitary: 0,
            thermal: 0,
            electrical: 0,
            partition: 0,
            fire: 0,
        };
        for (const item of reconciledItems)
            counts[item.discipline] += 1;
        return { items: reconciledItems, bom, unresolved, counts };
    }
}
//# sourceMappingURL=multi-discipline-takeoff-builder.js.map