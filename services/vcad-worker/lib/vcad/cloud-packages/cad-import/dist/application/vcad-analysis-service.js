import { JsonCadReader, } from "../json-cad-reader.js";
import { rawToCadEntities, } from "../raw-to-cad-entity.js";
import { classifyEntities, } from "../entity-classifier.js";
import { ImportPipeline, } from "../pipeline/import-pipeline.js";
import { ComponentExtractor, } from "../component-extraction/component-extractor.js";
import { EquipmentDetector, } from "../equipment-detection/equipment-detector.js";
import { HvacSemanticSystemBuilder, } from "../system-builder/hvac-semantic-system-builder.js";
import { SemanticQuantityTakeoffBuilder, } from "../quantity-takeoff/semantic-quantity-takeoff-builder.js";
import { DuctCenterlinePairingBuilder, } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import { DuctCenterlineDiscoveryBuilder, } from "../quantity-takeoff/duct-centerline-discovery-builder.js";
import { DuctDimensionAnnotationExtractor, } from "../duct-pieces/duct-dimension-annotation-extractor.js";
import { DuctDimensionAssociator, } from "../duct-pieces/duct-dimension-associator.js";
import { DuctStraightRunBuilder, } from "../duct-pieces/duct-straight-run-builder.js";
import { DuctStraightRunDimensionResolver, } from "../duct-pieces/duct-straight-run-dimension-resolver.js";
import { DuctStraightRunInferenceResolver, } from "../duct-pieces/duct-straight-run-inference-resolver.js";
import { DuctStraightPieceBuilder, } from "../duct-pieces/duct-straight-piece-builder.js";
import { DuctJunctionTopologyBuilder, } from "../duct-pieces/duct-junction-topology-builder.js";
import { DuctTopologyPieceDetector, } from "../duct-pieces/duct-topology-piece-detector.js";
import { DuctReductionShapeDetector, } from "../duct-pieces/duct-reduction-shape-detector.js";
import { DuctReductionShapeValidator, } from "../duct-pieces/duct-reduction-shape-validator.js";
import { DuctReductionShapeDimensionResolver, } from "../duct-pieces/duct-reduction-shape-dimension-resolver.js";
import { DuctRectangularElbowShapeDetector, } from "../duct-pieces/duct-rectangular-elbow-shape-detector.js";
import { DuctRectangularElbowDimensionResolver, } from "../duct-pieces/duct-rectangular-elbow-dimension-resolver.js";
import { DuctBoundaryTransitionDetector, } from "../duct-pieces/duct-boundary-transition-detector.js";
import { DuctCatalogPieceDetector, } from "../duct-pieces/duct-catalog-piece-detector.js";
import { DuctVerticalOffsetAnnotationDetector, } from "../duct-pieces/duct-vertical-offset-annotation-detector.js";
import { DuctProductCatalogDetector, } from "../duct-pieces/duct-product-catalog-detector.js";
import { HVAC_SMOKE_CONTROL_PRODUCT_FAMILIES, } from "../../../construction-model/dist/index.js";
import { PlanRegionDetector, } from "../plan-region-detector.js";
import { PipeTakeoffBuilder, } from "./pipe-takeoff-builder.js";
import { MultiDisciplineTakeoffBuilder, } from "./multi-discipline-takeoff-builder.js";
import { DrawingDisciplineClassifier, } from "./drawing-discipline-classifier.js";
import { filterReductionsOverlappingTopology, } from "./reduction-topology-consensus.js";
export class VcadAnalysisService {
    reader;
    pipeline;
    componentExtractor;
    equipmentDetector;
    semanticBuilder;
    semanticTakeoffBuilder;
    centerlineBuilder;
    centerlineDiscoveryBuilder;
    dimensionExtractor;
    dimensionAssociator;
    runBuilder;
    runDimensionResolver;
    runInferenceResolver;
    straightPieceBuilder;
    junctionBuilder;
    topologyPieceDetector;
    reductionShapeDetector;
    reductionShapeValidator;
    reductionDimensionResolver;
    elbowShapeDetector;
    elbowDimensionResolver;
    boundaryTransitionDetector;
    catalogPieceDetector;
    verticalOffsetDetector;
    ductProductCatalogDetector;
    planRegionDetector;
    pipeTakeoffBuilder;
    multiDisciplineTakeoffBuilder;
    drawingDisciplineClassifier;
    constructor(reader = new JsonCadReader(), pipeline = new ImportPipeline(), componentExtractor = new ComponentExtractor(), equipmentDetector = new EquipmentDetector(), semanticBuilder = new HvacSemanticSystemBuilder(), semanticTakeoffBuilder = new SemanticQuantityTakeoffBuilder(), centerlineBuilder = new DuctCenterlinePairingBuilder(), centerlineDiscoveryBuilder = new DuctCenterlineDiscoveryBuilder(), dimensionExtractor = new DuctDimensionAnnotationExtractor(), dimensionAssociator = new DuctDimensionAssociator(), runBuilder = new DuctStraightRunBuilder(), runDimensionResolver = new DuctStraightRunDimensionResolver(), runInferenceResolver = new DuctStraightRunInferenceResolver(), straightPieceBuilder = new DuctStraightPieceBuilder(), junctionBuilder = new DuctJunctionTopologyBuilder(), topologyPieceDetector = new DuctTopologyPieceDetector(), reductionShapeDetector = new DuctReductionShapeDetector(), reductionShapeValidator = new DuctReductionShapeValidator(), reductionDimensionResolver = new DuctReductionShapeDimensionResolver(), elbowShapeDetector = new DuctRectangularElbowShapeDetector(), elbowDimensionResolver = new DuctRectangularElbowDimensionResolver(), boundaryTransitionDetector = new DuctBoundaryTransitionDetector(), catalogPieceDetector = new DuctCatalogPieceDetector(), verticalOffsetDetector = new DuctVerticalOffsetAnnotationDetector(), ductProductCatalogDetector = new DuctProductCatalogDetector(), planRegionDetector = new PlanRegionDetector(), pipeTakeoffBuilder = new PipeTakeoffBuilder(), multiDisciplineTakeoffBuilder = new MultiDisciplineTakeoffBuilder(), drawingDisciplineClassifier = new DrawingDisciplineClassifier()) {
        this.reader = reader;
        this.pipeline = pipeline;
        this.componentExtractor = componentExtractor;
        this.equipmentDetector = equipmentDetector;
        this.semanticBuilder = semanticBuilder;
        this.semanticTakeoffBuilder = semanticTakeoffBuilder;
        this.centerlineBuilder = centerlineBuilder;
        this.centerlineDiscoveryBuilder = centerlineDiscoveryBuilder;
        this.dimensionExtractor = dimensionExtractor;
        this.dimensionAssociator = dimensionAssociator;
        this.runBuilder = runBuilder;
        this.runDimensionResolver = runDimensionResolver;
        this.runInferenceResolver = runInferenceResolver;
        this.straightPieceBuilder = straightPieceBuilder;
        this.junctionBuilder = junctionBuilder;
        this.topologyPieceDetector = topologyPieceDetector;
        this.reductionShapeDetector = reductionShapeDetector;
        this.reductionShapeValidator = reductionShapeValidator;
        this.reductionDimensionResolver = reductionDimensionResolver;
        this.elbowShapeDetector = elbowShapeDetector;
        this.elbowDimensionResolver = elbowDimensionResolver;
        this.boundaryTransitionDetector = boundaryTransitionDetector;
        this.catalogPieceDetector = catalogPieceDetector;
        this.verticalOffsetDetector = verticalOffsetDetector;
        this.ductProductCatalogDetector = ductProductCatalogDetector;
        this.planRegionDetector = planRegionDetector;
        this.pipeTakeoffBuilder = pipeTakeoffBuilder;
        this.multiDisciplineTakeoffBuilder = multiDisciplineTakeoffBuilder;
        this.drawingDisciplineClassifier = drawingDisciplineClassifier;
    }
    async analyzeFile(path) {
        const drawing = await this.reader.read(path);
        return this.analyze(drawing);
    }
    analyzeJson(json) {
        return this.analyze(this.reader.parse(json));
    }
    analyze(drawing) {
        /*
         * 2.3.8.0 - always detect the actual plan region. Earlier versions forced
         * sanitary AutoCAD drawings to `whole-drawing` as soon as several CM/CB/VM
         * linetypes were found. On real sheets that also includes legends, title
         * blocks and detail tables, so legend samples became the apparent network.
         * PlanRegionDetector now works on PreviewEntities (architectural/XREF visual
         * geometry) and layout viewports, while takeoff still uses analytical Entities.
         */
        const detectedRegions = this.planRegionDetector.detect(drawing);
        const visualEntities = drawing.previewEntities?.length
            ? drawing.previewEntities
            : drawing.entities;
        const wholeDrawingBounds = (() => {
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            for (const entity of visualEntities) {
                for (const point of entity.points) {
                    minX = Math.min(minX, point.x);
                    minY = Math.min(minY, point.y);
                    maxX = Math.max(maxX, point.x);
                    maxY = Math.max(maxY, point.y);
                }
            }
            return Number.isFinite(minX)
                ? { minX, minY, maxX, maxY }
                : { minX: 0, minY: 0, maxX: 1, maxY: 1 };
        })();
        const regions = detectedRegions.length > 0
            ? detectedRegions
            : [
                {
                    id: "PLAN-001",
                    name: "Plan 1",
                    source: "whole-drawing",
                    bounds: wholeDrawingBounds,
                    entityIds: visualEntities.map((entity) => entity.id),
                    layoutNames: [],
                    viewportIds: [],
                    viewports: [],
                    confidence: 0.5,
                    evidence: [
                        "fallback-whole-drawing",
                    ],
                },
            ];
        const plans = regions.map((region) => this.namespacePlanResult(this.analyzeSingle(this.subDrawingForRegion(drawing, region), region)));
        return this.combinePlanResults(drawing, plans);
    }
    analyzeSingle(drawing, region) {
        const entities = classifyEntities(rawToCadEntities(drawing.entities));
        /*
         * Separăm geometria folosită la analiză de geometria folosită la
         * verificarea vizuală. AutoCAD Bridge 2.3.7.0 exportă în PreviewEntities
         * inclusiv blocuri şi XREF-uri încărcate, însă în Entities păstrează doar
         * entităţile sigure pentru cantităţi (plus traseele MEP codificate).
         * Astfel planul poate fi afişat complet fără ca mobilierul/arhitectura din
         * XREF să fie măsurate accidental ca instalaţii.
         */
        const previewEntitiesRaw = rawToCadEntities(drawing.previewEntities ??
            drawing.entities);
        /*
         * 2.3.7.4 - analytical geometry must never disappear from the visual trace.
         * AutoCAD intentionally limits PreviewEntities on large XREF drawings, while
         * Entities continues to carry the bounded MEP/text stream used for takeoff.
         * 2.3.7.3 built the plan only from PreviewEntities; when the preview budget
         * expired before the sanitary network was encountered, quantities could be
         * present but the user saw only review dots / a few fragments. Merge every
         * analytical entity back into the visual source by id. This does NOT add any
         * geometry to the BOM - it only makes the verification view faithful to the
         * geometry that was actually analysed.
         */
        const previewEntityById = new Map(previewEntitiesRaw.map((entity) => [entity.id, entity]));
        for (const entity of entities) {
            if (!previewEntityById.has(entity.id))
                previewEntityById.set(entity.id, entity);
        }
        const previewEntities = [...previewEntityById.values()];
        const paperSpaceEntities = rawToCadEntities(drawing.paperSpaceEntities);
        const disciplineContext = this.drawingDisciplineClassifier.classify(drawing.name, [
            ...entities,
            ...paperSpaceEntities,
        ]);
        /*
         * FIX 3.6.21 - clasificatorul de disciplină alege UN singur "primary"
         * pentru toată planșa. Un plan real de ventilație/desfumare poate fi
         * clasificat greșit (ex. ca termic sau electric) atunci când conține
         * text/layere din alte discipline pe fundalul XREF, iar înainte de
         * acest fix asta dezactiva complet analiza HVAC (systems: 0,
         * ductPieces: 0) chiar dacă planul conținea sute de segmente reale de
         * tubulatură. Rețeaua de canal este deja clasificată entitate-cu-
         * entitate de `classifyEntities` (kind "network" + componentType
         * "duct"), independent de disciplina planșei - dacă există un număr
         * semnificativ de asemenea entități, HVAC rămâne activ chiar dacă
         * disciplina "principală" a câștigat altceva.
         */
        const ductNetworkEntityCount = entities.filter((entity) => entity.kind === "network" && entity.componentType === "duct").length;
        const hvacEnabled = disciplineContext.primary === "hvac" ||
            disciplineContext.confidence < 0.58 ||
            ductNetworkEntityCount >= 20;
        const components = this.componentExtractor.extract(entities);
        const systems = this.pipeline.run(entities);
        const semantic = this.semanticBuilder.build(systems, entities);
        /*
         * Rulează și reconcilierea semantică. Dacă o componentă
         * ajunge în două familii HVAC, builder-ul aruncă o eroare
         * în loc să dubleze cantitatea în tăcere.
         */
        this.semanticTakeoffBuilder.build(semantic, entities);
        const equipmentResult = this.equipmentDetector.detect(entities, components, {
            documentName: drawing.name,
            documentEntities: paperSpaceEntities,
        });
        const annotations = this.dimensionExtractor.extract(this.toBridgeEntities(drawing.entities));
        /*
         * Centerline-urile nu mai depind exclusiv de sistemele care au un
         * echipament atașat. ImportPipeline păstrează această noțiune pentru
         * semantică, dar tubulatura fizică trebuie citită chiar și atunci când
         * este un fragment independent în plan.
         *
         * Adnotările A×B sunt transmise și discovery-ului. Ele permit recuperarea
         * canalelor desenate pe layere generice/XREF: geometria este acceptată
         * numai dacă este confirmată prin proximitate și lățime.
         */
        const semanticCenterlines = systems.flatMap((system) => this.centerlineBuilder.build(system, entities).centerlines);
        const geometryDiscovery = this.centerlineDiscoveryBuilder.build(entities, annotations);
        const centerlines = this.centerlineDiscoveryBuilder.merge(semanticCenterlines, geometryDiscovery.centerlines);
        const directAssignments = this.dimensionAssociator.associate(centerlines, annotations, entities);
        const runs = this.runBuilder.build(centerlines);
        const resolvedRuns = this.runDimensionResolver.resolve(runs, centerlines, annotations, entities);
        const inference = this.runInferenceResolver.resolve(runs, resolvedRuns, centerlines, annotations, entities);
        const allResolvedRuns = [
            ...resolvedRuns,
            ...inference.inferredRuns,
        ];
        const topologyAssignments = this.bestAssignments([
            ...directAssignments,
            ...this.runAssignments(allResolvedRuns),
        ]);
        /*
         * ==========================================================
         * SCHIMBĂRI DE COTĂ DIN TEXT
         * ==========================================================
         *
         * Exemple:
         *
         * "coborare sub grinda"
         *
         * Geometria 2D poate rămâne aparent dreaptă,
         * dar textul indică un offset vertical real.
         *
         * Pentru fiecare offset confirmat:
         *
         * - 2 × RC90 la coborâre;
         * - 2 × RC90 la ridicare;
         *
         * = 4 × RC90.
         */
        let verticalOffsetPieces = this.verticalOffsetDetector.detect(entities, centerlines, topologyAssignments, annotations);
        const junctions = this.junctionBuilder.build(centerlines);
        /*
         * ==========================================================
         * PIESE DE TUBULATURĂ - PIPELINE COMPLET
         * ==========================================================
         * 1. RR geometry-first
         * 2. RC geometry-first
         * 3. RTE/RTR topology-first
         * 4. RSC/RSE pe limita dintre două tronsoane
         * 5. fallback pentru întreg catalogul: RRL/RRB/RP/RO/RCA/etc.
         * 6. block/text explicit pentru piesele speciale (RCD/RCDJ/YAKA/PL).
         */
        const reductionShapeDetection = this.reductionShapeDetector.detect(centerlines, entities);
        const reductionShapeValidation = this.reductionShapeValidator.validate(reductionShapeDetection.candidates);
        const reductionResolution = this.reductionDimensionResolver.resolve(reductionShapeValidation.accepted, centerlines, directAssignments, allResolvedRuns, annotations);
        const elbowShapeDetection = this.elbowShapeDetector.detect(centerlines);
        const elbowResolution = this.elbowDimensionResolver.resolve(elbowShapeDetection.candidates, centerlines, directAssignments, allResolvedRuns, reductionShapeValidation.accepted);
        const topologyPieces = this.topologyPieceDetector.detect(junctions, centerlines, topologyAssignments);
        const teePieces = topologyPieces.filter((piece) => piece.type === "tee" ||
            piece.type === "reduced-tee");
        /*
         * FIX 3.6.13 - rezultatele topologice cu 2 brațe nu mai sunt aruncate.
         * Detectorul știa deja să recunoască RR/RC, însă pipeline-ul publica
         * numai RTE/RTR. Pe planul real asta elimina reduceri și coturi valide.
         */
        const topologyReductionPieces = topologyPieces.filter((piece) => piece.type === "reduction" && piece.code === "RR");
        const topologyElbowPieces = topologyPieces.filter((piece) => piece.type === "rectangular-elbow" && piece.code === "RC");
        const reductionTopologyConsensus = filterReductionsOverlappingTopology(reductionResolution.pieces, teePieces);
        const acceptedReductionPieces = this.deduplicateDuctPieces([
            ...reductionTopologyConsensus.accepted,
            ...topologyReductionPieces,
        ]);
        /*
         * FIX 3.6.12 - recuperare RR la limita dintre două tronsoane.
         *
         * Detectorul exista deja, dar fusese scos complet din pipeline după ce
         * o versiune veche accepta orice schimbare A×B între axe apropiate.
         * Îl reintroducem numai printr-un filtru geometric/topologic strict:
         * - ambele secțiuni trebuie să fie rezolvate de detector;
         * - schimbarea trebuie să fie locală, pe aceeași axă;
         * - nu poate coincide cu un nod de ramificație 3+ căi;
         * - nu poate dubla un RR geometry-shape deja acceptat.
         */
        const boundaryTransitionDetection = this.boundaryTransitionDetector.detect(centerlines, allResolvedRuns, annotations, entities);
        const recoveredBoundaryReductions = this.filterRecoveredBoundaryTransitions(boundaryTransitionDetection.pieces, junctions, [
            ...acceptedReductionPieces,
        ]);
        /*
         * ==========================================================
         * ELIMINARE COTURI FALSE ÎN POZIȚII DE TEU / RAMIFICAȚIE
         * ==========================================================
         *
         * Un punct cu 3 sau mai multe brațe nu este un cot simplu.
         *
         * Detectorul geometry-shape poate vedea două dintre brațe
         * și poate forma artificial un RC.
         *
         * Topologia are prioritate:
         *
         *   2 brațe + schimbare direcție -> posibil RC
         *   3+ brațe                    -> ramificație / teu
         *
         * Coturile verticale rezultate din
         * "coborare sub grinda" NU trec prin acest filtru.
         */
        const branchJunctions = junctions.filter((junction) => junction.arms.length >= 3);
        const elbowRecordByShapeId = new Map(elbowResolution.debugRecords.map((record) => [
            record.shapeId,
            record,
        ]));
        const shapePlanarElbowPieces = elbowResolution.pieces.filter((piece) => {
            const shapeId = piece.evidence
                .find((evidence) => evidence.startsWith("shape:"))
                ?.slice("shape:".length);
            if (!shapeId) {
                return true;
            }
            const elbowRecord = elbowRecordByShapeId.get(shapeId);
            if (!elbowRecord) {
                return true;
            }
            const belongsToBranch = branchJunctions.some((junction) => {
                if (junction.systemId !==
                    elbowRecord.systemId) {
                    return false;
                }
                const distanceMm = Math.hypot(junction.position.x -
                    elbowRecord.x, junction.position.y -
                    elbowRecord.y);
                /*
                 * Aceeași zonă fizică de fitting.
                 *
                 * 250 mm este suficient pentru
                 * toleranța centerline/CAD fără să
                 * eliminăm un cot aflat mai departe.
                 */
                return (distanceMm <=
                    250);
            });
            return !belongsToBranch;
        });
        const planarElbowPieces = this.deduplicateDuctPieces([
            ...shapePlanarElbowPieces,
            ...topologyElbowPieces,
        ]);
        /*
         * FIX 3.6.13 - un RC confirmat de nota "coborare sub grinda" nu poate
         * rămâne simultan și în categoria coturilor normale. Reconcilierea
         * mută numai clustere complete de 4 RC90 cu aceeași secțiune/sistem.
         */
        const offsetElbowReconciliation = this.verticalOffsetDetector.reconcilePlanarElbows(verticalOffsetPieces, planarElbowPieces);
        verticalOffsetPieces = offsetElbowReconciliation.verticalOffsetPieces;
        const reconciledPlanarElbowPieces = offsetElbowReconciliation.planarElbowPieces;
        /*
     * ==========================================================
     * RSC / RSE
     * ==========================================================
     *
     * NU generăm schimbări de secțiune doar pentru că
     * două centerline-uri apropiate au A×B diferit.
     *
     * Într-un plan cu mai multe ramuri și secțiuni,
     * această regulă produce reduceri false.
     *
     * RSC / RSE trebuie să provină numai din:
     *
     * 1. geometrie reală de reducție;
     * 2. contur explicit de tranziție;
     * 3. block/text explicit RSC / RSE.
     *
     * Detectorul boundary-transition intră în lista autoritară numai după
     * validarea locală geometrică/topologică din 3.6.12.
     */
        const authoritativeFittings = this.deduplicateDuctPieces([
            /*
             * Reducerile reale detectate din contur
             * rămân perfect valabile.
             */
            ...acceptedReductionPieces.map((piece) => ({
                ...piece,
                detectionMode: piece.evidence.some((row) => row.includes("full-plan-recovery:two-arm-reduction"))
                    ? "topology-two-arm"
                    : "geometry-shape+topology-consensus",
            })),
            ...recoveredBoundaryReductions.map((piece) => ({
                ...piece,
                detectionMode: "boundary-transition+topology-validation",
                evidence: [
                    ...piece.evidence,
                    "ground-truth-recovery:boundary-transition",
                ],
            })),
            /*
             * Coturile reale din geometria 2D.
             */
            ...reconciledPlanarElbowPieces.map((piece) => ({
                ...piece,
                detectionMode: piece.evidence.some((row) => row.includes("full-plan-recovery:two-arm-elbow"))
                    ? "topology-two-arm"
                    : "geometry-shape",
            })),
            /*
             * Teuri / ramificații reale.
             */
            ...teePieces.map((piece) => ({
                ...piece,
                detectionMode: "topology",
            })),
            /*
             * Boundary transitions brute NU sunt publicate. Doar candidații
             * validați mai sus intră în lista autoritară.
             */
        ]);
        const catalogFallbackPieces = this.catalogPieceDetector.detect(centerlines, topologyAssignments, entities, authoritativeFittings);
        const baseFittings = this.deduplicateDuctPieces([
            ...authoritativeFittings,
            ...catalogFallbackPieces,
        ]);
        const smokeAwareFittings = this.promoteSmokeControlPieces(baseFittings, entities);
        const catalogProductPieces = this.ductProductCatalogDetector.detect(entities);
        const fittings = this.mergeCatalogProductPieces(smokeAwareFittings, catalogProductPieces);
        const straightBuild = this.straightPieceBuilder.build(allResolvedRuns);
        const straightPieces = this.promoteSmokeControlPieces(straightBuild.pieces.map((piece) => ({
            ...piece,
            detectionMode: "straight-run",
        })), entities);
        const allPieces = [
            ...straightPieces,
            ...fittings,
            /*
             * Piesele de schimbare de cotă sunt adăugate
             * DUPĂ detectorii geometrici.
             *
             * Nu le deduplicăm cu coturile văzute în 2D,
             * deoarece acestea reprezintă coturi în plan
             * vertical, invizibile în proiecția 2D.
             */
            ...verticalOffsetPieces,
        ];
        const pipeTakeoff = hvacEnabled
            ? this.pipeTakeoffBuilder.build(entities)
            : { items: [], unresolved: [] };
        const disciplineTakeoff = this.multiDisciplineTakeoffBuilder.build(entities, {
            drawingName: drawing.name,
            context: disciplineContext,
            legendEntries: equipmentResult.planDocument.legendEntries,
        });
        const exactTrace = disciplineContext.primary === "sanitary"
            ? this.buildAutoCadExactTrace(entities, disciplineTakeoff.items)
            : undefined;
        /*
         * O planșă clasificată cu încredere ca IS/IC/IT/IE/PSI nu mai
         * produce rezultate HVAC accidentale. Acesta este guard-ul care
         * elimină, de exemplu, CU-RD frigorific dintr-un plan sanitar.
         */
        const equipment = hvacEnabled
            ? equipmentResult.equipment.map((item) => this.mapEquipment(item))
            : [];
        const ductRuns = hvacEnabled
            ? this.mapRuns(runs, allResolvedRuns)
            : [];
        const ductPieces = hvacEnabled
            ? allPieces.map((piece) => this.mapPiece(piece))
            : [];
        const unresolved = [
            ...(hvacEnabled
                ? [
                    ...this.buildUnresolved(inference.stillUnresolvedRuns, junctions, fittings, semantic.unresolvedSystems.map((system) => system.id)),
                    ...this.buildReductionUnresolved(reductionResolution.debugRecords),
                    ...this.buildElbowUnresolved(elbowResolution.debugRecords),
                    ...pipeTakeoff.unresolved,
                ]
                : []),
            ...disciplineTakeoff.unresolved,
        ];
        const reviewItems = [
            ...(hvacEnabled
                ? this.buildReviewItems(equipmentResult.equipment, allPieces, junctions, reductionResolution.debugRecords, elbowResolution.debugRecords)
                : []),
            ...disciplineTakeoff.items
                .filter((item) => item.reviewRequired)
                .map((item) => ({
                id: `REVIEW:DISC:${item.id}`,
                category: "discipline",
                discipline: item.discipline,
                sourceId: item.id,
                code: item.code,
                label: item.label,
                x: item.x ?? 0,
                y: item.y ?? 0,
                confidence: item.confidence,
                status: item.status,
                defaultDecision: "pending",
                parameters: item.parameters,
                evidence: item.evidence,
                sourceIds: item.sourceIds,
            })),
        ];
        const bom = this.consolidateBom([
            ...(hvacEnabled
                ? this.buildBom(allPieces, equipmentResult.equipment, pipeTakeoff.items)
                : []),
            ...disciplineTakeoff.bom,
        ]);
        const autoCadWholeDrawingEvidence = region.evidence.find((item) => item.startsWith("autocad-sanitary-routes-whole-drawing:"));
        const autoCadWholeDrawingCount = autoCadWholeDrawingEvidence
            ? Number(autoCadWholeDrawingEvidence.split(":").pop())
            : undefined;
        const physicalAutoCadRouteCount = exactTrace?.summary.routeEntityCount ?? autoCadWholeDrawingCount;
        const warnings = [
            `Disciplină detectată: ${disciplineContext.primary} (${Math.round(disciplineContext.confidence * 100)}%). ${disciplineContext.evidence.slice(0, 4).join("; ")}`,
            ...(Number.isFinite(physicalAutoCadRouteCount)
                ? [`AutoCAD Bridge: ModelSpace complet analizat; ${physicalAutoCadRouteCount} segmente fizice de traseu sanitar codificat au fost păstrate pentru cantități (geometria din legendă este doar referință).`]
                : []),
            ...(exactTrace
                ? [`Exact Trace AutoCAD: ${exactTrace.summary.routeEntityCount} segmente de traseu și ${exactTrace.summary.textEntityCount} texte urmărite individual; ${exactTrace.summary.droppedRouteEntityCount} segmente codificate pierdute înainte de BOM; ${exactTrace.summary.unassignedPipeSpecTextCount} etichete de țeavă rămase neatribuite.`]
                : []),
            ...(hvacEnabled
                ? [`Recuperare fittinguri 3.6.15: RR topology ${topologyReductionPieces.length} + RR boundary ${boundaryTransitionDetection.acceptedPieces} candidați -> ${recoveredBoundaryReductions.length} validați; tee ${teePieces.length}; RC topology ${topologyElbowPieces.length}; RC cu port propagat ${reconciledPlanarElbowPieces.filter((piece) => piece.evidence.some((row) => row.includes("elbow-opposite-port"))).length}; offseturi sub grindă ${verticalOffsetPieces.length}; RC reclasificate în offset ${offsetElbowReconciliation.consumedElbows}.`]
                : []),
            ...this.buildWarnings(drawing, equipmentResult.planDocument
                .legendEntries.length, equipmentResult.planDocument
                .titleBlock, unresolved, new Set(disciplineTakeoff.items
                .map((item) => item.parameters.legendCode)
                .filter((value) => typeof value === "string" && value.length > 0)).size),
        ];
        const semanticSystemCount = semantic.vrvSystems.length +
            semantic.pressureSystems.length +
            semantic.exhaustSystems.length +
            semantic.freshAirSystems.length +
            semantic.supplyAirSystems.length;
        return {
            id: region.id,
            name: region.name,
            source: region.source,
            bounds: region.bounds,
            layoutNames: region.layoutNames,
            viewportIds: region.viewportIds,
            viewports: region.viewports,
            confidence: region.confidence,
            evidence: region.evidence,
            summary: {
                modelSpaceEntities: drawing.entities.length,
                paperSpaceEntities: drawing.paperSpaceEntities.length,
                systems: hvacEnabled ? systems.length : 0,
                semanticSystems: hvacEnabled ? semanticSystemCount : 0,
                components: hvacEnabled ? components.length : 0,
                equipment: equipment.length,
                centerlines: hvacEnabled ? centerlines.length : 0,
                centerlineLengthMm: hvacEnabled ? Math.round(centerlines.reduce((sum, centerline) => sum +
                    centerline.lengthMm, 0)) : 0,
                junctions: hvacEnabled ? junctions.length : 0,
                straightRuns: hvacEnabled ? runs.length : 0,
                resolvedStraightRuns: hvacEnabled ? allResolvedRuns.length : 0,
                unresolvedStraightRuns: hvacEnabled ? inference.stillUnresolvedRuns
                    .length : 0,
                straightPieces: hvacEnabled ? straightBuild.pieces.length : 0,
                freeFlangePieces: hvacEnabled ? straightBuild.freeFlangePieces : 0,
                fittings: hvacEnabled ? fittings.length : 0,
                pipePieces: pipeTakeoff.items.length,
                unresolvedJunctions: unresolved.filter((item) => item.category ===
                    "junction").length,
                reviewItems: reviewItems.length,
                bomLines: bom.length,
                sanitaryItems: disciplineTakeoff.counts.sanitary,
                thermalItems: disciplineTakeoff.counts.thermal,
                electricalItems: disciplineTakeoff.counts.electrical,
                partitionItems: disciplineTakeoff.counts.partition,
                fireItems: disciplineTakeoff.counts.fire,
                detectedDiscipline: disciplineContext.primary,
                disciplineConfidence: disciplineContext.confidence,
            },
            titleBlock: equipmentResult.planDocument
                .titleBlock,
            legend: equipmentResult.planDocument
                .legendEntries,
            equipment,
            ductRuns,
            ductPieces,
            pipes: pipeTakeoff.items,
            disciplineItems: disciplineTakeoff.items,
            bom,
            reviewItems,
            unresolved,
            warnings,
            exactTrace,
            preview: this.buildPreview(previewEntities, hvacEnabled ? centerlines : [], hvacEnabled ? topologyAssignments : [], equipment, reviewItems, disciplineTakeoff.items, disciplineContext.primary),
        };
    }
    subDrawingForRegion(drawing, region) {
        const ids = new Set(region.entityIds);
        const layoutNames = new Set(region.layoutNames);
        const paperSpaceEntities = layoutNames.size > 0
            ? drawing.paperSpaceEntities.filter((entity) => {
                const layoutName = entity.properties.layoutName;
                return (typeof layoutName ===
                    "string" &&
                    layoutNames.has(layoutName));
            })
            : drawing.paperSpaceEntities;
        const previewEntities = (drawing.previewEntities ?? drawing.entities).filter((entity) => {
            if (ids.has(entity.id))
                return true;
            if (region.source === "whole-drawing")
                return true;
            const marginX = Math.max(500, (region.bounds.maxX - region.bounds.minX) * 0.02);
            const marginY = Math.max(500, (region.bounds.maxY - region.bounds.minY) * 0.02);
            return entity.points.some((point) => point.x >= region.bounds.minX - marginX &&
                point.x <= region.bounds.maxX + marginX &&
                point.y >= region.bounds.minY - marginY &&
                point.y <= region.bounds.maxY + marginY);
        });
        const marginX = Math.max(500, (region.bounds.maxX - region.bounds.minX) * 0.025);
        const marginY = Math.max(500, (region.bounds.maxY - region.bounds.minY) * 0.025);
        const entityTouchesRegion = (entity) => entity.points.some((point) => point.x >= region.bounds.minX - marginX &&
            point.x <= region.bounds.maxX + marginX &&
            point.y >= region.bounds.minY - marginY &&
            point.y <= region.bounds.maxY + marginY);
        return {
            name: drawing.name,
            entities: drawing.entities.filter((entity) => ids.has(entity.id) ||
                region.source === "whole-drawing" ||
                entityTouchesRegion(entity)),
            previewEntities,
            paperSpaceEntities,
            layouts: (drawing.layouts ?? []).filter((layout) => layoutNames.size === 0 ||
                layoutNames.has(layout.name)),
        };
    }
    namespacePlanResult(plan) {
        const prefix = `${plan.id}:`;
        const namespaceId = (value) => value.startsWith(prefix)
            ? value
            : `${prefix}${value}`;
        const namespaceSystem = (value) => value
            ? namespaceId(value)
            : undefined;
        const namespaceEvidence = (evidence = []) => evidence.map((row) => {
            const text = String(row ?? "");
            const match = text.match(/^(straight-run|centerline(?:-\d+)?|centerline-[ACD]):(.+)$/i);
            if (!match) {
                return text;
            }
            return `${match[1]}:${namespaceId(match[2])}`;
        });
        return {
            ...plan,
            equipment: plan.equipment.map((item) => ({
                ...item,
                id: namespaceId(item.id),
            })),
            ductRuns: plan.ductRuns.map((item) => ({
                ...item,
                id: namespaceId(item.id),
                systemId: namespaceId(item.systemId),
                centerlineIds: item.centerlineIds?.map(namespaceId),
            })),
            ductPieces: plan.ductPieces.map((item) => ({
                ...item,
                id: namespaceId(item.id),
                systemId: namespaceSystem(item.systemId),
                evidence: namespaceEvidence(item.evidence),
            })),
            pipes: plan.pipes.map((item) => ({
                ...item,
                id: namespaceId(item.id),
            })),
            disciplineItems: plan.disciplineItems.map((item) => ({
                ...item,
                id: namespaceId(item.id),
            })),
            bom: plan.bom.map((item) => ({
                ...item,
                id: namespaceId(item.id),
                reviewItemIds: item.reviewItemIds.map(namespaceId),
            })),
            reviewItems: plan.reviewItems.map((item) => ({
                ...item,
                id: namespaceId(item.id),
                sourceId: namespaceId(item.sourceId),
                systemId: namespaceSystem(item.systemId),
                evidence: namespaceEvidence(item.evidence),
            })),
            unresolved: plan.unresolved.map((item) => ({
                ...item,
                id: namespaceId(item.id),
                systemId: namespaceSystem(item.systemId),
            })),
            preview: {
                ...plan.preview,
                texts: plan.preview.texts?.map((item) => ({
                    ...item,
                    id: namespaceId(item.id),
                })),
                centerlines: plan.preview.centerlines.map((item) => ({
                    ...item,
                    id: namespaceId(item.id),
                    systemId: namespaceId(item.systemId),
                })),
                equipment: plan.preview.equipment.map((item) => ({
                    ...item,
                    id: namespaceId(item.id),
                    reviewId: item.reviewId
                        ? namespaceId(item.reviewId)
                        : undefined,
                })),
                fittings: plan.preview.fittings.map((item) => ({
                    ...item,
                    id: namespaceId(item.id),
                    reviewId: item.reviewId
                        ? namespaceId(item.reviewId)
                        : undefined,
                    centerlineId: item.centerlineId
                        ? namespaceId(item.centerlineId)
                        : undefined,
                    evidence: namespaceEvidence(item.evidence),
                })),
                unresolved: plan.preview.unresolved.map((item) => ({
                    ...item,
                    id: namespaceId(item.id),
                    reviewId: item.reviewId
                        ? namespaceId(item.reviewId)
                        : undefined,
                })),
            },
        };
    }
    buildAutoCadExactTrace(entities, disciplineItems) {
        const routeCodes = new Set(["CM", "CB", "VM", "CD", "CP", "CT", "CMX", "CTX", "CPH", "CPX"]);
        const isAutoCad = (entity) => typeof entity.metadata.source === "string" &&
            entity.metadata.source.toLowerCase() === "autocad-core-console";
        if (!entities.some(isAutoCad))
            return undefined;
        const isReferenceGeometry = (entity) => {
            const values = [entity.layer, entity.metadata.parentBlockName, entity.metadata.blockName]
                .filter((value) => typeof value === "string")
                .join(" ")
                .toUpperCase();
            return /LEGEND|LEGENDA|(?:^|[_\s-])LEG(?:SAN)?\d*(?:$|[_\s-])|X-LEG|CARTUS|TITLE\s*BLOCK|NOTES|TABEL/.test(values);
        };
        const sourceClass = (entity) => {
            if (isReferenceGeometry(entity))
                return "reference";
            const values = [entity.layer, entity.metadata.parentBlockName, entity.metadata.blockName]
                .filter((value) => typeof value === "string")
                .join(" ")
                .toUpperCase();
            if (/\bX[-_ ]?ARH\b|\bARH(?:ITECT)?\b|WIN[_-]?A\d/i.test(values))
                return "context";
            return "physical";
        };
        const exactRouteCode = (entity) => {
            const bridgeHint = typeof entity.metadata.routeCodeHint === "string"
                ? entity.metadata.routeCodeHint.trim().toUpperCase()
                : "";
            if (routeCodes.has(bridgeHint))
                return bridgeHint;
            const pattern = typeof entity.metadata.lineTypePatternText === "string"
                ? entity.metadata.lineTypePatternText.trim().toUpperCase()
                : "";
            if (routeCodes.has(pattern))
                return pattern;
            const ltype = [entity.metadata.lineTypeName, entity.metadata.lineType]
                .filter((value) => typeof value === "string")
                .join(" ")
                .toUpperCase();
            const layer = entity.layer.toUpperCase();
            const knownLayerCode = (() => {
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
            })();
            if (knownLayerCode && routeCodes.has(knownLayerCode))
                return knownLayerCode;
            for (const code of [...routeCodes].sort((a, b) => b.length - a.length)) {
                const embedded = new RegExp(`(?:^|[^A-Z])${code}(?:\\d|[^A-Z]|$)`);
                const token = new RegExp(`(?:^|[^A-Z0-9])${code}(?:$|[^A-Z0-9])`);
                if (embedded.test(ltype) || token.test(layer))
                    return code;
            }
            return undefined;
        };
        const lengthMm = (entity) => {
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
                total += Math.hypot(second.x - first.x, second.y - first.y, (second.z ?? 0) - (first.z ?? 0));
            }
            return total;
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
        const itemBySource = new Map();
        for (const item of disciplineItems) {
            if (item.discipline !== "sanitary")
                continue;
            for (const sourceId of item.sourceIds) {
                const bucket = itemBySource.get(sourceId) ?? [];
                bucket.push(item);
                itemBySource.set(sourceId, bucket);
            }
        }
        const routeEntities = entities
            .filter((entity) => isAutoCad(entity) &&
            sourceClass(entity) === "physical" &&
            (entity.type === "line" || entity.type === "polyline" || entity.type === "arc") &&
            Boolean(exactRouteCode(entity)))
            .map((entity) => {
            const routeCode = exactRouteCode(entity);
            const item = (itemBySource.get(entity.id) ?? []).find((candidate) => String(candidate.parameters.legendCode ?? "").toUpperCase() === routeCode);
            return {
                sourceId: entity.id,
                routeCode,
                layer: entity.layer,
                lineType: typeof entity.metadata.lineTypeName === "string" ? entity.metadata.lineTypeName : undefined,
                lineTypePatternText: typeof entity.metadata.lineTypePatternText === "string" ? entity.metadata.lineTypePatternText : undefined,
                lengthMm: lengthMm(entity),
                lengthSource: Number.isFinite(Number(entity.metadata.curveLengthMm))
                    ? "AutoCAD Curve"
                    : "geometrie V-CAD",
                points: entity.points.map((point) => ({ ...point })),
                sourceClass: "physical",
                ...(typeof item?.parameters.material === "string" ? { material: item.parameters.material } : {}),
                ...(typeof item?.parameters.DN === "number" ? { DN: item.parameters.DN } : {}),
                ...(typeof item?.parameters.specTextId === "string" ? { specTextId: item.parameters.specTextId } : {}),
                ...(typeof item?.parameters.specDistanceMm === "number" ? { specDistanceMm: item.parameters.specDistanceMm } : {}),
                ...(typeof item?.parameters.specStatus === "string" ? { specStatus: item.parameters.specStatus } : {}),
            };
        });
        // 2.3.7.8: păstrăm și geometria fizică ce NU a fost clasificată încă drept traseu.
        // Clientul o poate promova ulterior pe baza feedback-ului utilizatorului, fără
        // să afecteze BOM-ul până când utilizatorul o validează explicit.
        const routeIds = new Set(routeEntities.map((route) => route.sourceId));
        const routeCandidates = entities
            .filter((entity) => isAutoCad(entity) &&
            sourceClass(entity) === "physical" &&
            (entity.type === "line" || entity.type === "polyline" || entity.type === "arc") &&
            !routeIds.has(entity.id) &&
            entity.points.length >= 2)
            .map((entity) => ({
            sourceId: entity.id,
            routeCode: exactRouteCode(entity) || "TRASEU",
            layer: entity.layer,
            lineType: typeof entity.metadata.lineTypeName === "string" ? entity.metadata.lineTypeName : undefined,
            lineTypePatternText: typeof entity.metadata.lineTypePatternText === "string" ? entity.metadata.lineTypePatternText : undefined,
            lengthMm: lengthMm(entity),
            lengthSource: Number.isFinite(Number(entity.metadata.curveLengthMm))
                ? "AutoCAD Curve"
                : "geometrie V-CAD",
            points: entity.points.map((point) => ({ ...point })),
            sourceClass: "physical",
        }))
            .filter((route) => route.lengthMm > 1);
        const distanceToRoute = (x, y, route) => {
            let best = Number.POSITIVE_INFINITY;
            for (let index = 1; index < route.points.length; index += 1) {
                const first = route.points[index - 1];
                const second = route.points[index];
                if (!first || !second)
                    continue;
                best = Math.min(best, distancePointToSegment({ x, y }, first, second));
            }
            return best;
        };
        const rawTexts = entities
            .filter((entity) => {
            if (!isAutoCad(entity))
                return false;
            const text = typeof entity.metadata.text === "string"
                ? entity.metadata.text
                : typeof entity.metadata.contents === "string"
                    ? entity.metadata.contents
                    : "";
            return text.trim().length > 0;
        })
            .map((entity) => {
            const text = typeof entity.metadata.text === "string"
                ? entity.metadata.text
                : typeof entity.metadata.contents === "string"
                    ? entity.metadata.contents
                    : "";
            const point = entity.points[0] ?? { x: 0, y: 0, z: 0 };
            return {
                entity,
                sourceId: entity.id,
                entityType: typeof entity.metadata.sourceEntityType === "string" ? entity.metadata.sourceEntityType : typeof entity.metadata.rawType === "string" ? entity.metadata.rawType : entity.type,
                layer: entity.layer,
                text,
                x: point.x,
                y: point.y,
                sourceClass: sourceClass(entity),
                ...(typeof entity.metadata.parentBlockName === "string"
                    ? { parentBlockName: entity.metadata.parentBlockName }
                    : {}),
            };
        });
        const pipeSpecPattern = /(?:^|\b)(PP|PVC|HDPE|PEHD|PPR|PE-XA)\s*(?:DN)?\s*(\d{2,3})\b/i;
        const texts = rawTexts.map((entry) => {
            const spec = entry.text.match(pipeSpecPattern);
            if (!spec || entry.sourceClass !== "physical") {
                return {
                    sourceId: entry.sourceId,
                    entityType: entry.entityType,
                    layer: entry.layer,
                    text: entry.text,
                    x: entry.x,
                    y: entry.y,
                    sourceClass: entry.sourceClass,
                    ...(entry.parentBlockName ? { parentBlockName: entry.parentBlockName } : {}),
                    associationStatus: entry.sourceClass === "reference"
                        ? "reference"
                        : entry.sourceClass === "context"
                            ? "context"
                            : "physical-text",
                };
            }
            const material = spec[1].toUpperCase();
            const DN = Number(spec[2]);
            const layer = entry.layer.toUpperCase();
            const preferredCode = /CMBUC|BUCAT/.test(layer)
                ? "CB"
                : /(?:CFT|(?:^|[_\s-])CM(?:$|[_\s-])|CANAL)/.test(layer) && !/CMBUC/.test(layer)
                    ? "CM"
                    : /(?:^|[_\s-])CV(?:$|[_\s-])|VENT/.test(layer)
                        ? "VM"
                        : undefined;
            const preferredRoutes = preferredCode
                ? routeEntities.filter((route) => route.routeCode === preferredCode)
                : [];
            const searchRoutes = preferredRoutes.length > 0 ? preferredRoutes : routeEntities;
            let nearest;
            let nearestDistance = Number.POSITIVE_INFINITY;
            for (const route of searchRoutes) {
                const distance = distanceToRoute(entry.x, entry.y, route);
                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearest = route;
                }
            }
            const allowedDistance = preferredCode ? 900 : 750;
            if (!nearest || nearestDistance > allowedDistance) {
                return {
                    sourceId: entry.sourceId,
                    entityType: entry.entityType,
                    layer: entry.layer,
                    text: entry.text,
                    x: entry.x,
                    y: entry.y,
                    sourceClass: entry.sourceClass,
                    ...(entry.parentBlockName ? { parentBlockName: entry.parentBlockName } : {}),
                    material,
                    DN,
                    associationStatus: "unassigned",
                };
            }
            return {
                sourceId: entry.sourceId,
                entityType: entry.entityType,
                layer: entry.layer,
                text: entry.text,
                x: entry.x,
                y: entry.y,
                sourceClass: entry.sourceClass,
                ...(entry.parentBlockName ? { parentBlockName: entry.parentBlockName } : {}),
                routeCode: nearest.routeCode,
                material,
                DN,
                nearestRouteSourceId: nearest.sourceId,
                routeDistanceMm: Number(nearestDistance.toFixed(1)),
                associationStatus: "route-spec",
            };
        });
        const pipeSpecTexts = texts.filter((entry) => pipeSpecPattern.test(entry.text) && entry.sourceClass === "physical");
        const matchedPipeSpecTexts = pipeSpecTexts.filter((entry) => entry.associationStatus === "route-spec");
        const representedRouteIds = new Set(disciplineItems
            .filter((item) => item.discipline === "sanitary")
            .flatMap((item) => item.sourceIds));
        const byRoute = {};
        for (const route of routeEntities) {
            const current = byRoute[route.routeCode] ?? { entities: 0, lengthMm: 0 };
            current.entities += 1;
            current.lengthMm += route.lengthMm;
            byRoute[route.routeCode] = current;
        }
        const takeoffLengthByRoute = new Map();
        for (const item of disciplineItems) {
            if (item.discipline !== "sanitary" || item.unit !== "m")
                continue;
            const routeCode = String(item.parameters.legendCode ?? "").trim().toUpperCase();
            if (!routeCodes.has(routeCode))
                continue;
            const current = takeoffLengthByRoute.get(routeCode) ?? 0;
            takeoffLengthByRoute.set(routeCode, current + item.quantity * 1000);
        }
        for (const [routeCode, routeSummary] of Object.entries(byRoute)) {
            const takeoffLengthMm = takeoffLengthByRoute.get(routeCode) ?? 0;
            routeSummary.takeoffLengthMm = takeoffLengthMm;
            routeSummary.deltaMm = takeoffLengthMm - routeSummary.lengthMm;
        }
        return {
            engine: "AutoCAD Exact Trace",
            routeEntities,
            routeCandidates,
            texts,
            summary: {
                routeEntityCount: routeEntities.length,
                textEntityCount: texts.length,
                physicalTextEntityCount: texts.filter((entry) => entry.sourceClass === "physical").length,
                referenceTextEntityCount: texts.filter((entry) => entry.sourceClass === "reference").length,
                contextTextEntityCount: texts.filter((entry) => entry.sourceClass === "context").length,
                pipeSpecTextCount: pipeSpecTexts.length,
                matchedPipeSpecTextCount: matchedPipeSpecTexts.length,
                droppedRouteEntityCount: routeEntities.filter((route) => !representedRouteIds.has(route.sourceId)).length,
                unassignedPipeSpecTextCount: pipeSpecTexts.length - matchedPipeSpecTexts.length,
                byRoute,
            },
        };
    }
    combinePlanResults(drawing, plans) {
        const summary = this.combineSummaries(drawing, plans);
        const titleBlock = this.bestTitleBlock(plans);
        const legend = this.mergeLegend(plans);
        const equipment = plans.flatMap((plan) => plan.equipment);
        const ductRuns = plans.flatMap((plan) => plan.ductRuns);
        const ductPieces = plans.flatMap((plan) => plan.ductPieces);
        const pipes = plans.flatMap((plan) => plan.pipes);
        const disciplineItems = plans.flatMap((plan) => plan.disciplineItems);
        const reviewItems = plans.flatMap((plan) => plan.reviewItems);
        const unresolved = plans.flatMap((plan) => plan.unresolved);
        const warnings = [
            ...(plans.length > 1
                ? [
                    `V-CAD a separat desenul în ${plans.length} planuri/zone și le-a analizat independent pentru a evita asocierea textelor și cantităților între niveluri.`,
                ]
                : []),
            ...[
                ...new Set(plans.flatMap((plan) => plan.warnings.map((warning) => plans.length > 1
                    ? `${plan.name}: ${warning}`
                    : warning))),
            ],
        ];
        return {
            version: "2.3",
            generatedAt: new Date().toISOString(),
            documentName: drawing.name,
            summary,
            titleBlock,
            legend,
            equipment,
            ductRuns,
            ductPieces,
            pipes,
            disciplineItems,
            bom: this.consolidateBom(plans.flatMap((plan) => plan.bom)),
            reviewItems,
            unresolved,
            warnings,
            exactTrace: plans.length === 1
                ? plans[0]?.exactTrace
                : undefined,
            preview: this.combinePreviews(plans.map((plan) => plan.preview)),
            primaryPlanId: this.selectPrimaryPlanId(plans),
            plans,
        };
    }
    selectPrimaryPlanId(plans) {
        if (plans.length === 0)
            return undefined;
        const maxEntities = Math.max(...plans.map((plan) => Number(plan.summary.modelSpaceEntities ?? 0)), 1);
        const maxArea = Math.max(...plans.map((plan) => Math.max(1, plan.bounds.maxX - plan.bounds.minX) *
            Math.max(1, plan.bounds.maxY - plan.bounds.minY)), 1);
        const score = (plan) => {
            const entityRatio = Number(plan.summary.modelSpaceEntities ?? 0) / maxEntities;
            const area = Math.max(1, plan.bounds.maxX - plan.bounds.minX) *
                Math.max(1, plan.bounds.maxY - plan.bounds.minY);
            const areaRatio = area / maxArea;
            const viewportBonus = plan.source === "layout+model" || plan.source === "layout-viewport"
                ? 1000
                : 0;
            const titleBonus = /\bPLAN\b|ETAJ|PARTER|SUBSOL|NIVEL/i.test(plan.name)
                ? 300
                : 0;
            const legendPenalty = /LEGEND|LEGENDA|TABEL|CARTU[SȘ]|NOT[EA]/i.test(plan.name)
                ? 1000
                : 0;
            return (viewportBonus +
                plan.confidence * 250 +
                entityRatio * 650 +
                areaRatio * 450 +
                titleBonus -
                legendPenalty);
        };
        return [...plans]
            .sort((first, second) => score(second) - score(first))[0]
            ?.id;
    }
    combineSummaries(drawing, plans) {
        const sum = (key) => plans.reduce((total, plan) => total +
            Number(plan.summary[key] ?? 0), 0);
        return {
            modelSpaceEntities: drawing.entities.length,
            paperSpaceEntities: drawing.paperSpaceEntities.length,
            systems: sum("systems"),
            semanticSystems: sum("semanticSystems"),
            components: sum("components"),
            equipment: sum("equipment"),
            centerlines: sum("centerlines"),
            centerlineLengthMm: sum("centerlineLengthMm"),
            junctions: sum("junctions"),
            straightRuns: sum("straightRuns"),
            resolvedStraightRuns: sum("resolvedStraightRuns"),
            unresolvedStraightRuns: sum("unresolvedStraightRuns"),
            straightPieces: sum("straightPieces"),
            freeFlangePieces: sum("freeFlangePieces"),
            fittings: sum("fittings"),
            pipePieces: sum("pipePieces"),
            unresolvedJunctions: sum("unresolvedJunctions"),
            reviewItems: sum("reviewItems"),
            bomLines: this.consolidateBom(plans.flatMap((plan) => plan.bom)).length,
            sanitaryItems: sum("sanitaryItems"),
            thermalItems: sum("thermalItems"),
            electricalItems: sum("electricalItems"),
            partitionItems: sum("partitionItems"),
            fireItems: sum("fireItems"),
            detectedDiscipline: (() => {
                const detected = plans
                    .map((plan) => plan.summary.detectedDiscipline)
                    .filter((value) => Boolean(value));
                const unique = [...new Set(detected)];
                return unique.length === 1 ? unique[0] : undefined;
            })(),
            disciplineConfidence: (() => {
                const detected = plans
                    .map((plan) => plan.summary.detectedDiscipline)
                    .filter((value) => Boolean(value));
                const unique = [...new Set(detected)];
                if (unique.length !== 1)
                    return undefined;
                const values = plans
                    .filter((plan) => plan.summary.detectedDiscipline === unique[0])
                    .map((plan) => plan.summary.disciplineConfidence)
                    .filter((value) => typeof value === "number");
                return values.length > 0
                    ? Math.min(...values)
                    : undefined;
            })(),
        };
    }
    consolidateBom(rows) {
        const grouped = new Map();
        for (const row of rows) {
            const key = [
                row.category,
                row.code,
                row.parameters,
                row.unit,
                /*
                 * FIX 3.6.15 - un ansamblu semantic (ex. 4 × RC90 pentru
                 * coborâre sub grindă) nu poate fi consolidat cu un fitting
                 * individual doar pentru că are același cod și aceeași secțiune.
                 */
                row.category === "fitting" ? row.description : "",
            ].join("|");
            const weight = Math.max(Math.abs(row.quantity), 1);
            const current = grouped.get(key);
            if (current) {
                current.line.quantity +=
                    row.quantity;
                current.confidenceSum +=
                    row.confidence *
                        weight;
                current.confidenceWeight +=
                    weight;
                if (row.status ===
                    "unresolved") {
                    current.line.status =
                        "unresolved";
                }
                for (const id of row.sourceIds) {
                    current.sourceIds.add(id);
                }
                for (const id of row.reviewItemIds) {
                    current.reviewIds.add(id);
                }
                continue;
            }
            grouped.set(key, {
                line: {
                    ...row,
                    id: "",
                },
                confidenceSum: row.confidence *
                    weight,
                confidenceWeight: weight,
                sourceIds: new Set(row.sourceIds),
                reviewIds: new Set(row.reviewItemIds),
            });
        }
        return [
            ...grouped.values(),
        ]
            .map((item, index) => ({
            ...item.line,
            id: `BOM-${String(index + 1).padStart(5, "0")}`,
            confidence: Number((item.confidenceSum /
                Math.max(item.confidenceWeight, 1)).toFixed(3)),
            sourceIds: [
                ...item.sourceIds,
            ],
            reviewItemIds: [
                ...item.reviewIds,
            ],
        }))
            .sort((first, second) => first.category.localeCompare(second.category) ||
            first.code.localeCompare(second.code) ||
            first.parameters.localeCompare(second.parameters));
    }
    combinePreviews(previews) {
        const background = previews.flatMap((preview) => preview.background);
        const texts = previews.flatMap((preview) => preview.texts ?? []);
        const centerlines = previews.flatMap((preview) => preview.centerlines);
        const equipment = previews.flatMap((preview) => preview.equipment);
        const fittings = previews.flatMap((preview) => preview.fittings);
        const unresolved = previews.flatMap((preview) => preview.unresolved);
        let minX = Number.POSITIVE_INFINITY;
        let minY = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        for (const preview of previews) {
            minX =
                Math.min(minX, preview.bounds.minX);
            minY =
                Math.min(minY, preview.bounds.minY);
            maxX =
                Math.max(maxX, preview.bounds.maxX);
            maxY =
                Math.max(maxY, preview.bounds.maxY);
        }
        const bounds = previews.length > 0 &&
            Number.isFinite(minX)
            ? {
                minX,
                minY,
                maxX,
                maxY,
            }
            : {
                minX: 0,
                minY: 0,
                maxX: 1,
                maxY: 1,
            };
        let drawingMinX = Number.POSITIVE_INFINITY;
        let drawingMinY = Number.POSITIVE_INFINITY;
        let drawingMaxX = Number.NEGATIVE_INFINITY;
        let drawingMaxY = Number.NEGATIVE_INFINITY;
        for (const preview of previews) {
            const drawingBounds = preview.drawingBounds ?? preview.bounds;
            drawingMinX = Math.min(drawingMinX, drawingBounds.minX);
            drawingMinY = Math.min(drawingMinY, drawingBounds.minY);
            drawingMaxX = Math.max(drawingMaxX, drawingBounds.maxX);
            drawingMaxY = Math.max(drawingMaxY, drawingBounds.maxY);
        }
        const drawingBounds = previews.length > 0 && Number.isFinite(drawingMinX)
            ? {
                minX: drawingMinX,
                minY: drawingMinY,
                maxX: drawingMaxX,
                maxY: drawingMaxY,
            }
            : bounds;
        let planMinX = Number.POSITIVE_INFINITY;
        let planMinY = Number.POSITIVE_INFINITY;
        let planMaxX = Number.NEGATIVE_INFINITY;
        let planMaxY = Number.NEGATIVE_INFINITY;
        for (const preview of previews) {
            const planBounds = preview.planBounds ?? preview.drawingBounds ?? preview.bounds;
            planMinX = Math.min(planMinX, planBounds.minX);
            planMinY = Math.min(planMinY, planBounds.minY);
            planMaxX = Math.max(planMaxX, planBounds.maxX);
            planMaxY = Math.max(planMaxY, planBounds.maxY);
        }
        const planBounds = previews.length > 0 && Number.isFinite(planMinX)
            ? { minX: planMinX, minY: planMinY, maxX: planMaxX, maxY: planMaxY }
            : drawingBounds;
        return {
            bounds,
            planBounds,
            drawingBounds,
            background,
            texts,
            centerlines,
            equipment,
            fittings,
            unresolved,
        };
    }
    bestTitleBlock(plans) {
        const score = (titleBlock) => Object.entries(titleBlock).reduce((count, [key, value]) => {
            if (key ===
                "additionalFields") {
                return count +
                    Object.keys(titleBlock.additionalFields ?? {}).length;
            }
            return count +
                (value !== undefined
                    ? 1
                    : 0);
        }, 0);
        const best = [...plans].sort((first, second) => score(second.titleBlock) -
            score(first.titleBlock))[0];
        return best?.titleBlock ??
            {
                additionalFields: {},
            };
    }
    mergeLegend(plans) {
        const result = [];
        const seen = new Set();
        for (const entry of plans.flatMap((plan) => plan.legend)) {
            const key = [
                entry.code ?? "",
                entry.description ?? "",
                entry.category ?? "",
            ].join("|");
            if (seen.has(key)) {
                continue;
            }
            seen.add(key);
            result.push(entry);
        }
        return result;
    }
    promoteSmokeControlPieces(pieces, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const smokeByCode = new Map(HVAC_SMOKE_CONTROL_PRODUCT_FAMILIES.map((family) => [
            family.code,
            family,
        ]));
        const codeForType = {
            "straight-duct": "RTD",
            "square-elbow": "CRD",
            "turning-vane-elbow": "CRD",
            reduction: "RRD",
            "concentric-transition": "RRD",
            "eccentric-transition": "RRD",
            tee: "RTED",
            "reduced-tee": "RTRD",
            "offset-piece": "RSD",
            "lateral-branch": "RRLD",
            "bilateral-branch": "RRBD",
            "pants-branch": "RPD",
            "end-cap": "RCAD",
        };
        return pieces.map((piece) => {
            const layers = piece.sourceEntityIds
                .map((id) => entityById.get(id)?.layer)
                .filter((layer) => Boolean(layer));
            if (layers.length === 0) {
                return piece;
            }
            const smokeLayerCount = layers.filter((layer) => /DESFUM|SMOKE|FUM|NOXE|E600|EXTRAG/i.test(layer)).length;
            if (smokeLayerCount <
                Math.max(1, Math.ceil(layers.length * 0.5))) {
                return piece;
            }
            const code = piece.type ===
                "rectangular-elbow"
                ? (piece.parameters.A1 !==
                    undefined &&
                    piece.parameters.A2 !==
                        undefined &&
                    piece.parameters.A1 !==
                        piece.parameters.A2
                    ? "RCRD"
                    : "CRD")
                : codeForType[piece.type];
            const family = code
                ? smokeByCode.get(code)
                : undefined;
            if (!family) {
                return piece;
            }
            return {
                ...piece,
                code: family.code,
                label: family.name,
                catalogFamilyId: family.id,
                catalogCategory: family.category,
                catalogKind: family.kind,
                evidence: [
                    ...piece.evidence,
                    `smoke-control-layer:${layers.join("|")}`,
                    `catalog-family:${family.id}`,
                ],
            };
        });
    }
    mergeCatalogProductPieces(geometricPieces, catalogPieces) {
        const semanticFamily = (piece) => {
            const value = `${piece.catalogFamilyId ?? ""} ${piece.code} ${piece.label}`
                .toLocaleLowerCase("ro-RO");
            if (/cot|elbow/.test(value)) {
                return "elbow";
            }
            if (/reduc|tranzi|secti|secți/.test(value)) {
                return "transition";
            }
            if (/teu|tee/.test(value)) {
                return "tee";
            }
            if (/pantal|bifur|branch|ramifica|deriva/.test(value)) {
                return "branch";
            }
            if (/capac|cap-/.test(value)) {
                return "cap";
            }
            if (/offset|devia|nivel|\brsd\b/.test(value)) {
                return "offset";
            }
            return piece.code;
        };
        const result = [
            ...geometricPieces,
        ];
        for (const catalog of catalogPieces) {
            const catalogFamily = semanticFamily(catalog);
            const duplicateIndex = result.findIndex((existing) => {
                if (!existing.position ||
                    !catalog.position) {
                    return false;
                }
                if (semanticFamily(existing) !==
                    catalogFamily) {
                    return false;
                }
                return Math.hypot(existing.position.x -
                    catalog.position.x, existing.position.y -
                    catalog.position.y) <= 250;
            });
            if (duplicateIndex < 0) {
                result.push(catalog);
                continue;
            }
            const existing = result[duplicateIndex];
            if (!existing) {
                continue;
            }
            /* Codul explicit din catalog bate clasificarea geometrică generică. */
            const keepMeasuredQuantity = catalog.includeInBom === false &&
                existing.includeInBom !== false &&
                existing.quantity > 0;
            result[duplicateIndex] = {
                ...catalog,
                parameters: keepMeasuredQuantity
                    ? {
                        ...existing.parameters,
                        ...catalog.parameters,
                    }
                    : catalog.parameters,
                quantity: keepMeasuredQuantity
                    ? existing.quantity
                    : catalog.quantity,
                unit: keepMeasuredQuantity
                    ? existing.unit
                    : catalog.unit,
                includeInBom: keepMeasuredQuantity
                    ? true
                    : catalog.includeInBom,
                sourceEntityIds: [
                    ...new Set([
                        ...existing.sourceEntityIds,
                        ...catalog.sourceEntityIds,
                    ]),
                ],
                evidence: [
                    ...new Set([
                        ...existing.evidence,
                        ...catalog.evidence,
                        `catalog-overrides:${existing.code}`,
                    ]),
                ],
                confidence: Math.max(existing.confidence, catalog.confidence),
                reviewRequired: Boolean(catalog.reviewRequired),
            };
        }
        return this.deduplicateDuctPieces(result);
    }
    filterRecoveredBoundaryTransitions(pieces, junctions, acceptedReductions) {
        const branchJunctions = junctions.filter((junction) => junction.arms.length >= 3);
        const result = [];
        for (const piece of pieces) {
            if (!piece.position || piece.code !== "RR" || piece.type !== "reduction") {
                continue;
            }
            const A = Number(piece.parameters?.A);
            const B = Number(piece.parameters?.B);
            const C = Number(piece.parameters?.C);
            const D = Number(piece.parameters?.D);
            const L = Number(piece.parameters?.L);
            if (![A, B, C, D, L].every((value) => Number.isFinite(value))) {
                continue;
            }
            const sectionDelta = Math.max(Math.abs(A - C), Math.abs(B - D));
            if (sectionDelta < 50 || L < 30 || L > 2000 || piece.confidence < 0.58) {
                continue;
            }
            const transitionPosition = piece.position;
            const branchOverlap = branchJunctions.some((junction) => {
                if (piece.sourceSystemId && junction.systemId !== piece.sourceSystemId) {
                    return false;
                }
                const localWidth = Math.max(...junction.arms.map((arm) => Number(arm.widthMm) || 0), A, C);
                const exclusionRadius = Math.max(90, Math.min(220, localWidth * 0.24));
                return Math.hypot(junction.position.x - transitionPosition.x, junction.position.y - transitionPosition.y) <= exclusionRadius;
            });
            if (branchOverlap) {
                continue;
            }
            const sectionPair = (candidate) => {
                const p = candidate.parameters ?? {};
                const first = [Number(p.A), Number(p.B)];
                const second = [Number(p.C), Number(p.D)];
                if (![...first, ...second].every(Number.isFinite)) {
                    return undefined;
                }
                const normalized = [first, second]
                    .map(([w, h]) => `${Math.round(w)}x${Math.round(h)}`)
                    .sort();
                return normalized.join("|");
            };
            const centerlineIds = (candidate) => candidate.evidence
                .filter((row) => /^centerline-[12]:/.test(row))
                .map((row) => row.slice(row.indexOf(":") + 1).replace(/^PLAN-\d+:/, ""));
            const evidencePoint = (candidate) => {
                if (candidate.position && Number.isFinite(candidate.position.x) && Number.isFinite(candidate.position.y)) {
                    return candidate.position;
                }
                const direct = candidate.evidence.find((row) =>
                    row.startsWith("transition-position:") || row.startsWith("junction-point:"));
                if (direct) {
                    const [x, y] = direct.slice(direct.indexOf(":") + 1).split(",").map(Number);
                    if (Number.isFinite(x) && Number.isFinite(y)) {
                        return { x, y };
                    }
                }
                const centers = candidate.evidence
                    .filter((row) => /^section-center-[12]:/.test(row))
                    .map((row) => row.slice(row.indexOf(":") + 1).split(",").map(Number))
                    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
                if (centers.length >= 2) {
                    return {
                        x: (centers[0][0] + centers[1][0]) / 2,
                        y: (centers[0][1] + centers[1][1]) / 2,
                    };
                }
                return undefined;
            };
            const duplicatesShape = acceptedReductions.some((existing) => {
                if (piece.sourceSystemId && existing.sourceSystemId && piece.sourceSystemId !== existing.sourceSystemId) {
                    return false;
                }
                const existingPoint = evidencePoint(existing);
                const piecePoint = evidencePoint(piece) ?? transitionPosition;
                if (!existingPoint || !piecePoint) {
                    return false;
                }
                const distance = Math.hypot(existingPoint.x - piecePoint.x, existingPoint.y - piecePoint.y);
                if (distance <= Math.max(120, Math.min(300, Math.max(A, C) * 0.35))) {
                    return true;
                }
                /*
                 * FIX 3.6.15 - aceeași reducție poate fi descrisă simultan de
                 * conturul shape și de boundary-transition, cu punctele centrale
                 * decalate de câteva sute de mm. Identitatea este suficient de
                 * puternică doar dacă perechea de secțiuni este aceeași ȘI cele
                 * două reprezentări împart un centerline. Reducțiile consecutive
                 * cu aceeași secțiune, aflate la metri distanță, rămân distincte.
                 */
                if (distance <= 600 && sectionPair(existing) === sectionPair(piece)) {
                    const existingCenterlines = centerlineIds(existing);
                    const pieceCenterlines = centerlineIds(piece);
                    if (existingCenterlines.some((id) => pieceCenterlines.includes(id))) {
                        return true;
                    }
                }
                return false;
            });
            if (duplicatesShape) {
                continue;
            }
            result.push(piece);
        }
        return this.deduplicateDuctPieces(result);
    }
    deduplicateDuctPieces(pieces) {
        const result = [];
        const transitionTypes = new Set([
            "reduction",
            "concentric-transition",
            "eccentric-transition",
        ]);
        const compatible = (first, second) => {
            const transitions = transitionTypes;
            const elbows = new Set([
                "rectangular-elbow",
                "square-elbow",
                "turning-vane-elbow",
            ]);
            if (first.type ===
                "catalog-ductwork-piece" &&
                second.type ===
                    "catalog-ductwork-piece") {
                return first.code ===
                    second.code;
            }
            return (first.type === second.type ||
                (transitions.has(first.type) &&
                    transitions.has(second.type)) ||
                (elbows.has(first.type) &&
                    elbows.has(second.type)));
        };
        for (const piece of pieces) {
            const sourceIds = new Set(piece.sourceEntityIds);
            const duplicateIndex = result.findIndex((existing) => {
                if (!compatible(existing, piece)) {
                    return false;
                }
                const existingShapeIds = existing.evidence
                    .filter((evidence) => evidence.startsWith("shape:"))
                    .map((evidence) => evidence.slice("shape:".length));
                const pieceShapeIds = piece.evidence
                    .filter((evidence) => evidence.startsWith("shape:"))
                    .map((evidence) => evidence.slice("shape:".length));
                const bothAreGeometryShapes = existingShapeIds.length > 0 &&
                    pieceShapeIds.length > 0;
                if (bothAreGeometryShapes) {
                    /*
                     * Two consecutive fittings legitimately share duct boundary
                     * entities / a centerline. Source overlap alone therefore does
                     * NOT mean they are the same physical fitting.
                     */
                    if (existingShapeIds.some((id) => pieceShapeIds.includes(id))) {
                        return true;
                    }
                    if (existing.position &&
                        piece.position) {
                        return (Math.hypot(existing.position.x -
                            piece.position.x, existing.position.y -
                            piece.position.y) <= 200);
                    }
                    return false;
                }
                if (existing.position &&
                    piece.position &&
                    Math.hypot(existing.position.x -
                        piece.position.x, existing.position.y -
                        piece.position.y) <= 200) {
                    return true;
                }
                /*
                 * FIX 3.6.11:
                 * Două teuri/coturi consecutive pot împărți aceeași entitate de
                 * contur sau aceeași axă. Source overlap NU este identitate fizică.
                 * Pentru fittingurile topologice, identitatea este nodul (junction)
                 * sau poziția locală. Astfel nu mai unim două teuri aflate la metri
                 * distanță doar pentru că folosesc aceeași linie CAD.
                 */
                const existingJunctionIds = existing.evidence
                    .filter((evidence) => evidence.startsWith("junction:") &&
                    !evidence.startsWith("junction-point:"))
                    .map((evidence) => evidence.slice("junction:".length));
                const pieceJunctionIds = piece.evidence
                    .filter((evidence) => evidence.startsWith("junction:") &&
                    !evidence.startsWith("junction-point:"))
                    .map((evidence) => evidence.slice("junction:".length));
                const topologyBound = existingJunctionIds.length > 0 ||
                    pieceJunctionIds.length > 0;
                if (topologyBound) {
                    /*
                     * FIX 3.6.13.1 - shape/topology reconciliation.
                     *
                     * Un fitting detectat din contur (shape:...) nu are evidence
                     * `junction:<id>`, dar are aceleași două centerline-uri și același
                     * `junction-point` ca versiunea topologică. Din 3.6.11, ramura
                     * topologyBound întorcea imediat false în această situație și
                     * același RC/RR era publicat de două ori.
                     *
                     * Deduplicăm NUMAI reprezentări mixte shape <-> topology și numai
                     * când identitatea geometrică este puternică: aceeași pereche de
                     * centerline-uri sau același punct de joncțiune. Două fittinguri
                     * topologice distincte rămân separate, la fel și două shape-uri
                     * consecutive.
                     */
                    const existingIsShape = existingShapeIds.length > 0;
                    const pieceIsShape = pieceShapeIds.length > 0;
                    const existingIsTopology = existingJunctionIds.length > 0;
                    const pieceIsTopology = pieceJunctionIds.length > 0;
                    const mixedShapeTopology = (existingIsShape && pieceIsTopology) ||
                        (pieceIsShape && existingIsTopology);
                    if (mixedShapeTopology) {
                        const centerlineIds = (candidate) => candidate.evidence
                            .filter((evidence) => /^centerline-[12]:/.test(evidence))
                            .map((evidence) => evidence.slice(evidence.indexOf(":") + 1));
                        const existingCenterlines = centerlineIds(existing);
                        const pieceCenterlines = centerlineIds(piece);
                        const sharedCenterlines = existingCenterlines.filter((id) => pieceCenterlines.includes(id));
                        if (sharedCenterlines.length >= 2) {
                            return true;
                        }
                        const junctionPoint = (candidate) => {
                            const row = candidate.evidence.find((evidence) => evidence.startsWith("junction-point:"));
                            if (!row) {
                                return undefined;
                            }
                            const [x, y] = row.slice("junction-point:".length).split(",").map(Number);
                            return Number.isFinite(x) && Number.isFinite(y)
                                ? { x, y }
                                : undefined;
                        };
                        const existingPoint = junctionPoint(existing);
                        const piecePoint = junctionPoint(piece);
                        if (existingPoint && piecePoint &&
                            Math.hypot(existingPoint.x - piecePoint.x, existingPoint.y - piecePoint.y) <= 200) {
                            return true;
                        }
                    }
                    return existingJunctionIds.some((id) => pieceJunctionIds.includes(id));
                }
                if (transitionTypes.has(existing.type) && transitionTypes.has(piece.type) &&
                    existing.position && piece.position) {
                    /*
                     * FIX 3.6.15 - adjacent reductions legitimately reuse duct
                     * boundary entities. Once two transition candidates are more
                     * than the local 200 mm identity radius apart, source-entity
                     * overlap is connectivity evidence, not physical identity.
                     */
                    return false;
                }
                if (existing.sourceEntityIds.some((id) => sourceIds.has(id))) {
                    return true;
                }
                return false;
            });
            if (duplicateIndex < 0) {
                result.push(piece);
                continue;
            }
            const existing = result[duplicateIndex];
            if (existing &&
                piece.confidence >
                    existing.confidence) {
                result[duplicateIndex] = {
                    ...piece,
                    sourceEntityIds: [
                        ...new Set([
                            ...existing.sourceEntityIds,
                            ...piece.sourceEntityIds,
                        ]),
                    ],
                    evidence: [
                        ...new Set([
                            ...existing.evidence,
                            ...piece.evidence,
                            "deduplicated-fitting",
                        ]),
                    ],
                };
            }
            else if (existing) {
                existing.sourceEntityIds = [
                    ...new Set([
                        ...existing.sourceEntityIds,
                        ...piece.sourceEntityIds,
                    ]),
                ];
                existing.evidence = [
                    ...new Set([
                        ...existing.evidence,
                        ...piece.evidence,
                        "deduplicated-fitting",
                    ]),
                ];
            }
        }
        return result;
    }
    toBridgeEntities(entities) {
        return entities.map((entity) => ({
            Id: entity.id,
            Type: entity.type,
            Layer: entity.layer,
            Points: entity.points.map((point) => ({
                X: point.x,
                Y: point.y,
                Z: point.z,
            })),
            Properties: entity.properties,
        }));
    }
    runAssignments(runs) {
        return runs.flatMap((run) => run.centerlineIds.map((centerlineId) => ({
            centerlineId,
            systemId: run.systemId,
            annotationId: run.annotationId ??
                `RUN:${run.id}`,
            annotationLayer: `RUN:${run.dimensionSource}`,
            widthMm: run.widthMm,
            heightMm: run.heightMm,
            distanceMm: run.distanceMm,
            geometryWidthMm: run.geometryWidthMm,
            geometryDifferenceMm: Math.abs(run.geometryWidthMm -
                run.widthMm),
            confidence: run.confidence,
        })));
    }
    bestAssignments(assignments) {
        const best = new Map();
        for (const assignment of assignments) {
            const current = best.get(assignment.centerlineId);
            if (current &&
                current.confidence >=
                    assignment.confidence) {
                continue;
            }
            best.set(assignment.centerlineId, assignment);
        }
        return [...best.values()];
    }
    mapEquipment(item) {
        return {
            id: item.id,
            type: item.type,
            tag: item.technicalData.tag,
            label: item.displayLabel,
            technicalData: item.technicalData,
            x: item.position.x,
            y: item.position.y,
            layer: item.layer,
            source: item.sourceKind,
            confidence: item.confidence,
            evidence: item.evidence.map((evidence) => evidence.description),
            sourceIds: [...item.sourceEntityIds],
        };
    }
    mapRuns(runs, resolvedRuns) {
        const resolvedById = new Map(resolvedRuns.map((run) => [
            run.id,
            run,
        ]));
        return runs.map((run) => {
            const resolved = resolvedById.get(run.id);
            if (!resolved) {
                return {
                    id: run.id,
                    systemId: run.systemId,
                    lengthMm: Math.round(run.lengthMm),
                    geometryWidthMm: Math.round(run.geometryWidthMm),
                    section: "UNRESOLVED",
                    centerlineIds: [...run.centerlineIds],
                    start: { x: run.start.x, y: run.start.y },
                    end: { x: run.end.x, y: run.end.y },
                    status: "unresolved",
                    qualityStatus: "unresolved",
                    qualityReason: "Nu există o adnotare A×B suficient de sigură pentru tronson.",
                };
            }
            const geometryDifferenceMm = Math.abs(run.geometryWidthMm -
                resolved.widthMm);
            const geometryToleranceMm = Math.max(150, resolved.widthMm * 0.2);
            let qualityStatus = "verified";
            let qualityReason = "A×B este compatibil cu lățimea geometrică a canalului.";
            if (resolved.widthMm <= 0 ||
                resolved.heightMm <= 0) {
                qualityStatus = "review";
                qualityReason = "Dimensiunea A×B conține o valoare invalidă.";
            }
            else if (geometryDifferenceMm >
                geometryToleranceMm) {
                qualityStatus = "review";
                qualityReason =
                    `A din adnotare diferă cu ${Math.round(geometryDifferenceMm)} mm față de geometria canalului.`;
            }
            else if (resolved.confidence < 0.6) {
                qualityStatus = "review";
                qualityReason =
                    "Dimensiunea a fost rezolvată cu încredere redusă și trebuie confirmată.";
            }
            return {
                id: run.id,
                systemId: run.systemId,
                lengthMm: Math.round(run.lengthMm),
                geometryWidthMm: Math.round(run.geometryWidthMm),
                section: `${resolved.widthMm}x${resolved.heightMm}`,
                centerlineIds: [...run.centerlineIds],
                start: { x: run.start.x, y: run.start.y },
                end: { x: run.end.x, y: run.end.y },
                widthMm: resolved.widthMm,
                heightMm: resolved.heightMm,
                dimensionSource: resolved.dimensionSource,
                confidence: resolved.confidence,
                status: "resolved",
                qualityStatus,
                qualityReason,
                geometryDifferenceMm: Math.round(geometryDifferenceMm),
            };
        });
    }
    mapPiece(piece) {
        const parameters = {};
        for (const [key, value] of Object.entries(piece.parameters)) {
            if (typeof value ===
                "number") {
                parameters[key] =
                    value;
            }
        }
        return {
            id: piece.id,
            code: piece.code,
            type: piece.type,
            label: piece.label,
            parameters,
            quantity: piece.quantity,
            unit: piece.unit,
            systemId: piece.sourceSystemId,
            confidence: piece.confidence,
            evidence: piece.evidence,
            sourceIds: [...piece.sourceEntityIds],
            x: piece.position?.x,
            y: piece.position?.y,
            detectionMode: piece.detectionMode,
            reviewRequired: piece.reviewRequired,
            catalogFamilyId: piece.catalogFamilyId,
            catalogCategory: piece.catalogCategory,
            catalogKind: piece.catalogKind,
            includeInBom: piece.includeInBom,
        };
    }
    buildUnresolved(unresolvedRuns, junctions, pieces, unresolvedSystemIds) {
        const result = unresolvedRuns.map((run) => ({
            id: run.id,
            category: "straight-run",
            systemId: run.systemId,
            description: `Tronson de ${Math.round(run.lengthMm)} mm fără A×B rezolvat. Dimensiunea rămâne UNRESOLVED.`,
            sourceIds: run.centerlineIds,
        }));
        const detectedJunctionIds = new Set(pieces.flatMap((piece) => piece.evidence
            .filter((evidence) => evidence.startsWith("junction:"))
            .map((evidence) => evidence.slice("junction:".length))));
        for (const junction of junctions) {
            if (junction.arms.length <
                3 ||
                detectedJunctionIds.has(junction.id)) {
                continue;
            }
            result.push({
                id: junction.id,
                category: "junction",
                systemId: junction.systemId,
                description: junction.arms.length === 3
                    ? "Jonctiune cu trei brațe identificată geometric, dar cel puțin o secțiune A×B lipsește sau geometria nu confirmă teul."
                    : `Jonctiune cu ${junction.arms.length} brațe care necesită verificare manuală.`,
                sourceIds: junction.arms.map((arm) => arm.centerlineId),
            });
        }
        for (const systemId of unresolvedSystemIds) {
            result.push({
                id: `UNRESOLVED:${systemId}`,
                category: "system",
                systemId,
                description: "Sistemul nu a putut fi încadrat semantic fără ambiguitate.",
                sourceIds: [],
            });
        }
        return result;
    }
    buildReductionUnresolved(records) {
        return records
            .filter((record) => record.status !==
            "accepted" &&
            record.status !==
                "same-section")
            .map((record) => ({
            id: `UNRESOLVED:${record.shapeId}`,
            category: "reduction",
            systemId: record.systemId,
            description: `Reducere geometrică ${record.shapeId}: ${record.status}. Porturile fără A×B rămân pentru verificare pe plan.`,
            sourceIds: record.sourceEntityIds,
        }));
    }
    buildElbowUnresolved(records) {
        return records
            .filter((record) => record.status !==
            "accepted")
            .map((record) => ({
            id: `UNRESOLVED:${record.shapeId}`,
            category: "elbow",
            systemId: record.systemId,
            description: record.status ===
                "height-mismatch"
                ? `Cot geometric ${record.shapeId}: B diferă între porturi; nu se inventează tranziție în cot.`
                : `Cot geometric ${record.shapeId}: ${record.status}. Necesită verificare pe plan.`,
            sourceIds: [
                record.firstCenterlineId,
                record.secondCenterlineId,
            ],
        }));
    }
    buildReviewItems(equipment, pieces, junctions, reductions, elbows) {
        const result = [];
        for (const item of equipment) {
            result.push({
                id: `REVIEW:EQ:${item.id}`,
                category: "equipment",
                sourceId: item.id,
                code: item.technicalData.tag ??
                    item.type,
                label: item.displayLabel,
                x: item.position.x,
                y: item.position.y,
                confidence: item.confidence,
                status: "resolved",
                defaultDecision: "pending",
                parameters: this.reviewEquipmentParameters(item),
                evidence: item.evidence.map((evidence) => evidence.description),
                sourceIds: item.sourceEntityIds,
            });
        }
        const reductionByShapeId = new Map(reductions.map((record) => [
            record.shapeId,
            record,
        ]));
        const elbowByShapeId = new Map(elbows.map((record) => [
            record.shapeId,
            record,
        ]));
        const junctionById = new Map(junctions.map((junction) => [
            junction.id,
            junction,
        ]));
        for (const piece of pieces) {
            if (piece.type ===
                "straight-duct") {
                continue;
            }
            const shapeId = piece.evidence
                .find((evidence) => evidence.startsWith("shape:"))
                ?.slice("shape:".length);
            const junctionId = piece.evidence
                .find((evidence) => evidence.startsWith("junction:"))
                ?.slice("junction:".length);
            const reduction = shapeId
                ? reductionByShapeId.get(shapeId)
                : undefined;
            const elbow = shapeId
                ? elbowByShapeId.get(shapeId)
                : undefined;
            const junction = junctionId
                ? junctionById.get(junctionId)
                : undefined;
            const position = piece.position ??
                reduction?.position ??
                (elbow
                    ? {
                        x: elbow.x,
                        y: elbow.y,
                    }
                    : junction?.position);
            if (!position) {
                continue;
            }
            result.push({
                id: `REVIEW:FIT:${piece.id}`,
                category: "fitting",
                sourceId: piece.id,
                code: piece.code,
                label: piece.label,
                systemId: piece.sourceSystemId,
                x: position.x,
                y: position.y,
                confidence: piece.confidence,
                status: piece.reviewRequired
                    ? "unresolved"
                    : "resolved",
                defaultDecision: "pending",
                parameters: this.reviewPieceParameters(piece),
                evidence: piece.evidence,
                sourceIds: piece.sourceEntityIds,
            });
        }
        for (const record of reductions) {
            if (record.status ===
                "accepted" ||
                record.status ===
                    "same-section") {
                continue;
            }
            result.push({
                id: `REVIEW:UNRESOLVED:${record.shapeId}`,
                category: "unresolved",
                sourceId: record.shapeId,
                code: "RR?",
                label: `Reducere – ${record.status}`,
                systemId: record.systemId,
                x: record.position.x,
                y: record.position.y,
                confidence: record.confidence,
                status: "unresolved",
                defaultDecision: "pending",
                parameters: {
                    geometryLengthMm: Math.round(record.geometryLengthMm),
                    first: record.first.section
                        ? `${record.first.section.widthMm}x${record.first.section.heightMm}`
                        : "UNRESOLVED",
                    second: record.second.section
                        ? `${record.second.section.widthMm}x${record.second.section.heightMm}`
                        : "UNRESOLVED",
                },
                evidence: [
                    `status:${record.status}`,
                    `geometry:${Math.round(record.geometryWidths.first)}→${Math.round(record.geometryWidths.second)}`,
                ],
                sourceIds: record.sourceEntityIds,
            });
        }
        for (const record of elbows) {
            if (record.status ===
                "accepted") {
                continue;
            }
            result.push({
                id: `REVIEW:UNRESOLVED:${record.shapeId}`,
                category: "unresolved",
                sourceId: record.shapeId,
                code: "RC?",
                label: `Cot – ${record.status}`,
                systemId: record.systemId,
                x: record.x,
                y: record.y,
                confidence: record.confidence,
                status: "unresolved",
                defaultDecision: "pending",
                parameters: {
                    angle: Math.round(record.angleDeg),
                    first: record.firstSection
                        ? `${record.firstSection.widthMm}x${record.firstSection.heightMm}`
                        : "UNRESOLVED",
                    second: record.secondSection
                        ? `${record.secondSection.widthMm}x${record.secondSection.heightMm}`
                        : "UNRESOLVED",
                },
                evidence: [
                    `status:${record.status}`,
                    `centerline-1:${record.firstCenterlineId}`,
                    `centerline-2:${record.secondCenterlineId}`,
                ],
                sourceIds: [
                    record.firstCenterlineId,
                    record.secondCenterlineId,
                ],
            });
        }
        const detectedJunctionIds = new Set(pieces.flatMap((piece) => piece.evidence
            .filter((evidence) => evidence.startsWith("junction:"))
            .map((evidence) => evidence.slice("junction:".length))));
        for (const junction of junctions) {
            if (junction.arms.length <
                3 ||
                detectedJunctionIds.has(junction.id)) {
                continue;
            }
            const isThreeArm = junction.arms.length ===
                3;
            result.push({
                id: `REVIEW:UNRESOLVED:${junction.id}`,
                category: "unresolved",
                sourceId: junction.id,
                code: isThreeArm
                    ? "RTE/RTR/RP/RRL?"
                    : "RRB/RP/YAKA?",
                label: isThreeArm
                    ? "Ramificație 3 căi de verificat"
                    : `Ramificație ${junction.arms.length} căi de verificat`,
                systemId: junction.systemId,
                x: junction.position.x,
                y: junction.position.y,
                confidence: Number(Math.min(0.65, junction.confidence).toFixed(3)),
                status: "unresolved",
                defaultDecision: "pending",
                parameters: {
                    arms: junction.arms.length,
                    angles: junction.anglesDeg
                        .map((angle) => Math.round(angle))
                        .join("/"),
                    ...(isThreeArm
                        ? {
                            teeRule: "La RTE/RTR, B trebuie să fie comun și egal pe toate cele 3 racorduri",
                        }
                        : {}),
                },
                evidence: [
                    `${junction.arms.length} brațe`,
                    `unghiuri:${junction.anglesDeg
                        .map((angle) => Math.round(angle))
                        .join(",")}`,
                    "ramificație neclasificată automat",
                    ...(isThreeArm
                        ? [
                            "invariant-RTE-RTR:B1=B2=B3",
                        ]
                        : []),
                ],
                sourceIds: junction.arms.map((arm) => arm.centerlineId),
            });
        }
        return result;
    }
    reviewPieceParameters(piece) {
        const result = {};
        for (const [key, value] of Object.entries(piece.parameters)) {
            if (typeof value ===
                "string" ||
                typeof value ===
                    "number" ||
                typeof value ===
                    "boolean") {
                result[key] =
                    value;
            }
        }
        return result;
    }
    reviewEquipmentParameters(item) {
        const result = {};
        for (const [key, value] of Object.entries(item.technicalData)) {
            if (typeof value ===
                "string" ||
                typeof value ===
                    "number" ||
                typeof value ===
                    "boolean") {
                result[key] =
                    value;
            }
        }
        return result;
    }
    buildBom(pieces, equipment, pipes) {
        const grouped = new Map();
        const add = (key, line) => {
            const current = grouped.get(key);
            if (current) {
                current.quantity +=
                    line.quantity;
                current.confidenceSum +=
                    line.confidence;
                current.confidenceCount +=
                    1;
                for (const id of line.sourceIds) {
                    current.sourceSet.add(id);
                }
                for (const id of line.reviewItemIds) {
                    current.reviewSet.add(id);
                }
                current.confidence =
                    Number((current.confidenceSum /
                        current.confidenceCount).toFixed(3));
                current.sourceIds = [
                    ...current.sourceSet,
                ];
                current.reviewItemIds = [
                    ...current.reviewSet,
                ];
                if (line.status ===
                    "unresolved") {
                    current.status =
                        "unresolved";
                }
                return;
            }
            grouped.set(key, {
                id: "",
                ...line,
                sourceSet: new Set(line.sourceIds),
                reviewSet: new Set(line.reviewItemIds),
                confidenceSum: line.confidence,
                confidenceCount: 1,
            });
        };
        for (const piece of pieces) {
            if (piece.includeInBom === false) {
                continue;
            }
            const parameters = this.formatParameters(piece.parameters);
            const category = piece.type === "straight-duct" ||
                piece.unit === "m"
                ? "duct"
                : "fitting";
            const semanticAssemblyClass = piece.evidence?.find((row) => row.startsWith("assembly-type:")) ?? "";
            add([
                category,
                piece.code,
                parameters,
                semanticAssemblyClass,
            ].join("|"), {
                category,
                code: piece.code,
                description: piece.label,
                parameters,
                quantity: piece.quantity,
                unit: piece.unit,
                confidence: piece.confidence,
                status: piece.reviewRequired
                    ? "unresolved"
                    : "resolved",
                sourceIds: piece.sourceEntityIds,
                reviewItemIds: piece.type ===
                    "straight-duct"
                    ? []
                    : [
                        `REVIEW:FIT:${piece.id}`,
                    ],
            });
        }
        for (const item of equipment) {
            const tag = item.technicalData.tag ??
                item.type;
            const parameters = this.formatEquipmentParameters(item);
            add([
                "equipment",
                item.type,
                item.displayLabel,
            ].join("|"), {
                category: "equipment",
                code: tag,
                description: item.displayLabel,
                parameters,
                quantity: 1,
                unit: "buc",
                confidence: item.confidence,
                status: "resolved",
                sourceIds: item.sourceEntityIds,
                reviewItemIds: [
                    `REVIEW:EQ:${item.id}`,
                ],
            });
        }
        for (const item of pipes) {
            const parameters = [
                item.diameterMm !==
                    undefined &&
                    `Ø${item.diameterMm} mm`,
            ]
                .filter((value) => typeof value ===
                "string")
                .join(", ");
            add([
                "pipe",
                item.code,
                item.diameterMm ??
                    "UNRESOLVED",
            ].join("|"), {
                category: "pipe",
                code: item.code,
                description: item.label,
                parameters,
                quantity: item.quantity,
                unit: item.unit,
                confidence: item.confidence,
                status: item.status,
                sourceIds: item.sourceIds,
                reviewItemIds: [],
            });
        }
        return [...grouped.values()]
            .map(({ sourceSet: _sourceSet, reviewSet: _reviewSet, confidenceSum: _confidenceSum, confidenceCount: _confidenceCount, ...line }, index) => ({
            ...line,
            id: `BOM-${String(index + 1).padStart(5, "0")}`,
        }))
            .sort((first, second) => first.category.localeCompare(second.category) ||
            first.code.localeCompare(second.code) ||
            first.parameters.localeCompare(second.parameters));
    }
    formatParameters(parameters) {
        const values = parameters;
        const preferredOrder = [
            "A",
            "B",
            "C",
            "D",
            "A1",
            "B1",
            "A2",
            "B2",
            "width",
            "height",
            "diameter",
            "diameter1",
            "diameter2",
            "diameter3",
            "diameter4",
            "L",
            "length",
            "R",
            "radius",
            "e",
            "f",
            "offsetE",
            "offsetF",
            "radiusRatio",
            "angle",
        ];
        const numericKeys = Object.keys(values)
            .filter((key) => typeof values[key] ===
            "number")
            .sort((first, second) => {
            const firstIndex = preferredOrder.indexOf(first);
            const secondIndex = preferredOrder.indexOf(second);
            return ((firstIndex < 0
                ? 999
                : firstIndex) -
                (secondIndex < 0
                    ? 999
                    : secondIndex) ||
                first.localeCompare(second));
        });
        return numericKeys
            .map((key) => {
            const suffix = key === "angle"
                ? "°"
                : key === "radiusRatio"
                    ? ""
                    : " mm";
            return `${key}=${values[key]}${suffix}`;
        })
            .join(", ");
    }
    formatEquipmentParameters(item) {
        const data = item.technicalData;
        return [
            data.model &&
                `model=${data.model}`,
            data.airflowM3h !== undefined &&
                `Q=${data.airflowM3h} m³/h`,
            data.pressurePa !== undefined &&
                `P=${data.pressurePa} Pa`,
            data.motorPowerKw !== undefined &&
                `motor=${data.motorPowerKw} kW`,
            data.powerKw !== undefined &&
                `putere=${data.powerKw} kW`,
            data.coolingCapacityKw !== undefined &&
                `răcire=${data.coolingCapacityKw} kW`,
            data.heatingCapacityKw !== undefined &&
                `încălzire=${data.heatingCapacityKw} kW`,
            data.diameterMm !== undefined &&
                `Ø${data.diameterMm} mm`,
            data.widthMm !== undefined &&
                data.heightMm !== undefined &&
                `${data.widthMm}x${data.heightMm} mm`,
        ]
            .filter((value) => typeof value ===
            "string")
            .join(", ");
    }
    buildWarnings(drawing, legendEntries, titleBlock, unresolved, recoveredRouteCodes = 0) {
        const warnings = [];
        if (drawing.paperSpaceEntities.length ===
            0) {
            warnings.push("Planul importat nu conține entități PaperSpace/Layout. Cartușul poate lipsi din fișier sau poate folosi obiecte CAD pe care importerul nu le-a convertit; geometria din ModelSpace rămâne disponibilă pentru analiză.");
        }
        if (legendEntries === 0 &&
            recoveredRouteCodes === 0) {
            warnings.push("Nu a fost identificată nicio intrare de legendă și niciun cod de traseu recuperabil din plan.");
        }
        else if (legendEntries === 0 && recoveredRouteCodes > 0) {
            warnings.push(`Legenda tabelară nu a fost extrasă ca text, dar V-CAD a recuperat ${recoveredRouteCodes} cod(uri) de traseu direct din geometrie/linetype/text și le-a folosit la cantități.`);
        }
        const titleValues = Object.entries(titleBlock).filter(([key, value]) => key !==
            "additionalFields" &&
            value !==
                undefined);
        if (titleValues.length ===
            0 &&
            Object.keys(titleBlock.additionalFields).length ===
                0) {
            warnings.push("Cartușul nu a fost identificat. Nu completăm proiectantul sau beneficiarul prin presupunere.");
        }
        if (unresolved.length >
            0) {
            warnings.push(`${unresolved.length} elemente necesită verificare. Acestea nu sunt transformate automat în cantități rezolvate.`);
        }
        return warnings;
    }
    buildPreview(entities, centerlines, assignments, equipment, reviewItems, disciplineItems = [], primaryDiscipline = "hvac") {
        const assignmentByCenterlineId = new Map(assignments.map((assignment) => [
            assignment.centerlineId,
            assignment,
        ]));
        const lines = centerlines.map((centerline) => {
            const assignment = assignmentByCenterlineId.get(centerline.id);
            return {
                id: centerline.id,
                systemId: centerline.systemId,
                x1: centerline.start.x,
                y1: centerline.start.y,
                x2: centerline.end.x,
                y2: centerline.end.y,
                widthMm: centerline.widthMm,
                sourceIds: [
                    ...new Set([
                        ...centerline.sourceEntityIds,
                        ...(centerline.boundaryEntityIds?.first ?? []),
                        ...(centerline.boundaryEntityIds?.second ?? []),
                    ]),
                ],
                status: (assignment
                    ? "resolved"
                    : "unresolved"),
                section: assignment
                    ? `${assignment.widthMm}x${assignment.heightMm}`
                    : undefined,
            };
        });
        /*
         * Overlay pentru traseele disciplinare detectate (sanitare/termice/electrice/
         * stingere). Până acum viewer-ul desena aici doar centerline-urile HVAC, ceea
         * ce făcea un traseu sanitar corect detectat să pară "invizibil". Folosim
         * geometria sursă a elementelor de tip metru și o suprapunem ca linie rezolvată.
         */
        const disciplineBySourceId = new Map();
        for (const item of disciplineItems) {
            if (item.unit !== "m" || item.quantity <= 0)
                continue;
            // sourceIds also contains evidence objects (legend samples, endpoint
            // circles, nearby text). Only sourceIds[0] is the measured linear entity.
            // Mapping every evidence id back to the item made the legend itself appear
            // as installed pipe in the topology preview.
            const measuredSourceId = item.sourceIds[0];
            if (!measuredSourceId)
                continue;
            const current = disciplineBySourceId.get(measuredSourceId);
            if (!current || current.confidence < item.confidence) {
                disciplineBySourceId.set(measuredSourceId, item);
            }
        }
        const disciplineLines = [];
        for (const entity of entities) {
            const item = disciplineBySourceId.get(entity.id);
            if (!item || !(entity.type === "line" || entity.type === "polyline" || entity.type === "arc"))
                continue;
            for (let index = 1; index < entity.points.length; index++) {
                const first = entity.points[index - 1];
                const second = entity.points[index];
                if (!first || !second)
                    continue;
                if (Math.hypot(second.x - first.x, second.y - first.y) < 1)
                    continue;
                const dn = typeof item.parameters.DN === "number" ? item.parameters.DN : undefined;
                const legendCode = typeof item.parameters.legendCode === "string" ? item.parameters.legendCode : undefined;
                disciplineLines.push({
                    id: `DISC-PREVIEW:${item.id}:${index}`,
                    systemId: legendCode ?? item.code,
                    x1: first.x,
                    y1: first.y,
                    x2: second.x,
                    y2: second.y,
                    widthMm: dn ?? 50,
                    status: item.status,
                    section: `${item.label}${dn ? ` · DN${dn}` : ""}`,
                });
            }
        }
        lines.push(...disciplineLines);
        /*
         * AutoCAD Exact Route overlay. Even if a route segment is still missing a
         * DN/material and therefore did not become a final discipline item, a CM /
         * CB / VM / CD / CP / CT code embedded in the real AutoCAD linetype is
         * already direct evidence that the geometry is part of the sanitary route.
         * Show it in the verification topology instead of hiding it behind review
         * dots. It remains unresolved until takeoff parameters are proven.
         */
        if (primaryDiscipline === "sanitary") {
            const routeCodes = ["CMX", "CTX", "CPH", "CPX", "CM", "CB", "VM", "CD", "CP", "CT"];
            const previewRouteCode = (entity) => {
                const direct = typeof entity.metadata.routeCodeHint === "string"
                    ? entity.metadata.routeCodeHint.trim().toUpperCase()
                    : "";
                if (routeCodes.includes(direct))
                    return direct;
                const haystack = [
                    entity.layer,
                    typeof entity.metadata.lineTypePatternText === "string" ? entity.metadata.lineTypePatternText : "",
                    typeof entity.metadata.lineTypeName === "string" ? entity.metadata.lineTypeName : "",
                    typeof entity.metadata.lineType === "string" ? entity.metadata.lineType : "",
                    typeof entity.metadata.lineTypeDescription === "string" ? entity.metadata.lineTypeDescription : "",
                ].join(" ").toUpperCase();
                return routeCodes.find((code) => new RegExp(`(?:^|[^A-Z])${code}(?:\d|[^A-Z]|$)`).test(haystack));
            };
            const alreadyDrawn = new Set(disciplineLines.map((line) => `${line.x1.toFixed(4)}:${line.y1.toFixed(4)}:${line.x2.toFixed(4)}:${line.y2.toFixed(4)}:${line.systemId}`));
            const rawRouteEntities = entities
                .filter((entity) => entity.type === "line" || entity.type === "polyline" || entity.type === "arc")
                .map((entity) => ({ entity, code: previewRouteCode(entity) }))
                .filter((item) => Boolean(item.code));
            const acceptedRouteEntityIds = new Set();
            for (const seed of rawRouteEntities) {
                const length = seed.entity.points.slice(1).reduce((sum, point, index) => {
                    const first = seed.entity.points[index];
                    return first ? sum + Math.hypot(point.x - first.x, point.y - first.y) : sum;
                }, 0);
                if (length >= 750) {
                    acceptedRouteEntityIds.add(seed.entity.id);
                    continue;
                }
                const endpoints = [seed.entity.points[0], seed.entity.points[seed.entity.points.length - 1]].filter(Boolean);
                const connected = rawRouteEntities.some((candidate) => {
                    if (candidate.entity.id === seed.entity.id || candidate.code !== seed.code)
                        return false;
                    const candidateEndpoints = [candidate.entity.points[0], candidate.entity.points[candidate.entity.points.length - 1]].filter(Boolean);
                    return endpoints.some((a) => candidateEndpoints.some((b) => a && b && Math.hypot(a.x - b.x, a.y - b.y) <= 260));
                });
                if (connected)
                    acceptedRouteEntityIds.add(seed.entity.id);
            }
            for (const entity of entities) {
                if (!(entity.type === "line" || entity.type === "polyline" || entity.type === "arc"))
                    continue;
                const code = previewRouteCode(entity);
                if (!code || !acceptedRouteEntityIds.has(entity.id))
                    continue;
                for (let index = 1; index < entity.points.length; index++) {
                    const first = entity.points[index - 1];
                    const second = entity.points[index];
                    if (!first || !second || Math.hypot(second.x - first.x, second.y - first.y) < 0.5)
                        continue;
                    const key = `${first.x.toFixed(4)}:${first.y.toFixed(4)}:${second.x.toFixed(4)}:${second.y.toFixed(4)}:${code}`;
                    if (alreadyDrawn.has(key))
                        continue;
                    alreadyDrawn.add(key);
                    lines.push({
                        id: `AUTOCAD-ROUTE:${entity.id}:${index}`,
                        systemId: code,
                        x1: first.x,
                        y1: first.y,
                        x2: second.x,
                        y2: second.y,
                        widthMm: 40,
                        status: "unresolved",
                        section: `AutoCAD ${code} - traseu direct din linetype`,
                    });
                }
            }
        }
        /*
         * Context vizual din desenul original. Nu este folosit pentru
         * cantități; este doar fundalul click-to-review din viewer.
         */
        const backgroundGeometry = entities
            .filter((entity) => entity.points.length >= 2 &&
            (entity.type === "line" ||
                entity.type === "polyline" ||
                entity.type === "arc" ||
                entity.type === "circle" ||
                entity.type === "ellipse"));
        /*
         * Nu tăiem fundalul după ordinea internă a DWG-ului. În planurile reale,
         * cadrul/cartuşul poate ocupa primele mii de entităţi iar geometria planului
         * vine mai târziu; vechiul slice(0, 15000) producea exact imaginea cu un
         * dreptunghi mare şi planul aparent dispărut. Dacă desenul e foarte mare,
         * eşantionăm uniform pe toată lista şi păstrăm în plus toate entităţile care
         * au generat cantităţi disciplinare.
         */
        const backgroundLimit = 160000;
        const importantSourceIds = new Set([
            ...disciplineItems.flatMap((item) => item.sourceIds),
            ...reviewItems.flatMap((item) => item.sourceIds),
            ...equipment.flatMap((item) => item.sourceIds ?? []),
        ]);
        const importantGeometry = backgroundGeometry.filter((entity) => importantSourceIds.has(entity.id));
        const remainingGeometry = backgroundGeometry.filter((entity) => !importantSourceIds.has(entity.id));
        const remainingSlots = Math.max(0, backgroundLimit - importantGeometry.length);
        const stride = remainingSlots > 0
            ? Math.max(1, Math.ceil(remainingGeometry.length / remainingSlots))
            : Number.POSITIVE_INFINITY;
        const sampledGeometry = remainingSlots > 0
            ? remainingGeometry.filter((_, index) => index % stride === 0).slice(0, remainingSlots)
            : [];
        const backgroundSelection = [
            ...importantGeometry,
            ...sampledGeometry,
        ];
        const background = backgroundSelection
            .map((entity) => ({
            id: entity.id,
            layer: entity.layer,
            type: entity.type,
            points: entity.points
                .slice(0, 480)
                .map((point) => ({
                x: point.x,
                y: point.y,
            })),
        }));
        const previewGeometryById = new Map(background.map((item) => [item.id, item]));
        const geometryForSourceIds = (sourceIds = []) => sourceIds
            .map((sourceId) => previewGeometryById.get(sourceId))
            .filter(Boolean)
            .map((item) => ({
            id: item.id,
            layer: item.layer,
            type: item.type,
            points: item.points.map((point) => ({ x: point.x, y: point.y })),
        }));
        const previewTexts = entities
            .filter((entity) => entity.type === "text" &&
            entity.points.length > 0 &&
            typeof entity.metadata.text === "string" &&
            entity.metadata.text.trim().length > 0)
            .slice(0, 24000)
            .map((entity) => {
            const point = entity.points[0];
            const rawHeight = entity.metadata.height;
            const rawRotation = entity.metadata.rotation;
            return {
                id: entity.id,
                text: String(entity.metadata.text)
                    .replace(/\\P/g, " ")
                    .replace(/\\(?:A|C|c|F|f|H|Q|T|W|p)[^;]*;/g, "")
                    .replace(/\\[LlOoKk]/g, "")
                    .replace(/[{}]/g, "")
                    .replace(/\s+/g, " ")
                    .trim()
                    .slice(0, 220),
                x: point.x,
                y: point.y,
                height: typeof rawHeight === "number" && Number.isFinite(rawHeight)
                    ? Math.max(1, Math.abs(rawHeight))
                    : undefined,
                rotation: typeof rawRotation === "number" && Number.isFinite(rawRotation)
                    ? rawRotation
                    : undefined,
                layer: entity.layer,
            };
        });
        const reviewBySourceId = new Map(reviewItems.map((item) => [
            item.sourceId,
            item,
        ]));
        const fittingPoints = reviewItems
            .filter((item) => item.category ===
            "fitting")
            .map((item) => ({
            id: item.sourceId,
            type: "fitting",
            label: item.label,
            code: item.code,
            x: item.x,
            y: item.y,
            reviewId: item.id,
            status: item.status,
            sourceIds: item.sourceIds,
            evidence: item.evidence,
            geometry: geometryForSourceIds(item.sourceIds),
            centerlineId: item.evidence
                .find((evidence) => evidence.startsWith("centerline:"))
                ?.slice("centerline:".length),
        }));
        const unresolvedPoints = reviewItems
            .filter((item) => item.category ===
            "unresolved" ||
            item.category ===
                "discipline")
            .map((item) => ({
            id: item.sourceId,
            type: "unresolved",
            label: item.label,
            code: item.code,
            x: item.x,
            y: item.y,
            reviewId: item.id,
            status: item.status,
        }));
        const equipmentPoints = equipment.map((item) => ({
            id: item.id,
            type: item.type,
            label: item.label,
            x: item.x,
            y: item.y,
            reviewId: reviewBySourceId.get(item.id)?.id,
            status: "resolved",
            sourceIds: item.sourceIds ?? reviewBySourceId.get(item.id)?.sourceIds ?? [],
            geometry: geometryForSourceIds(item.sourceIds ?? reviewBySourceId.get(item.id)?.sourceIds ?? []),
        }));
        const routePoints = lines.flatMap((line) => [
            { x: line.x1, y: line.y1 },
            { x: line.x2, y: line.y2 },
        ]);
        const foregroundPoints = [
            ...routePoints,
            ...equipmentPoints.map((item) => ({ x: item.x, y: item.y })),
            ...fittingPoints.map((item) => ({ x: item.x, y: item.y })),
            ...unresolvedPoints.map((item) => ({ x: item.x, y: item.y })),
        ];
        const drawingPoints = [
            ...background.flatMap((polyline) => polyline.points),
            ...previewTexts.map((item) => ({ x: item.x, y: item.y })),
            ...foregroundPoints,
        ];
        const boundsFor = (sourcePoints) => {
            if (sourcePoints.length === 0) {
                return { minX: 0, minY: 0, maxX: 1, maxY: 1 };
            }
            let minX = Number.POSITIVE_INFINITY;
            let minY = Number.POSITIVE_INFINITY;
            let maxX = Number.NEGATIVE_INFINITY;
            let maxY = Number.NEGATIVE_INFINITY;
            for (const point of sourcePoints) {
                minX = Math.min(minX, point.x);
                minY = Math.min(minY, point.y);
                maxX = Math.max(maxX, point.x);
                maxY = Math.max(maxY, point.y);
            }
            return { minX, minY, maxX, maxY };
        };
        /*
         * `bounds` este cadrul de lucru: dacă avem trasee detectate, viewer-ul se
         * deschide direct pe ele. `drawingBounds` păstrează extinderea întregului DWG
         * pentru butonul "Tot planul". Astfel cartușul/legenda sau geometriile
         * îndepărtate nu mai micșorează traseul real până devine imposibil de verificat.
         */
        const focusPoints = routePoints.length > 0
            ? routePoints
            : foregroundPoints.length > 0
                ? foregroundPoints
                : drawingPoints;
        const bounds = boundsFor(focusPoints);
        const drawingBounds = boundsFor(drawingPoints);
        /*
         * `planBounds` este cadrul implicit: include arhitectura din jurul rețelei,
         * dar nu lasă obiectele izolate/cartuşele foarte îndepărtate să facă planul
         * microscopic. Pentru un plan fără trasee, coincide cu întregul desen.
         */
        let planBounds = drawingBounds;
        if (routePoints.length > 0 && drawingPoints.length > 0) {
            const routeWidth = Math.max(1, bounds.maxX - bounds.minX);
            const routeHeight = Math.max(1, bounds.maxY - bounds.minY);
            const marginX = Math.max(15000, routeWidth * 0.35);
            const marginY = Math.max(15000, routeHeight * 0.35);
            const contextBox = {
                minX: bounds.minX - marginX,
                minY: bounds.minY - marginY,
                maxX: bounds.maxX + marginX,
                maxY: bounds.maxY + marginY,
            };
            const intersectsContext = (points) => {
                if (points.length === 0)
                    return false;
                const local = boundsFor(points);
                return !(local.maxX < contextBox.minX ||
                    local.minX > contextBox.maxX ||
                    local.maxY < contextBox.minY ||
                    local.minY > contextBox.maxY);
            };
            const contextPoints = [
                ...background
                    .filter((polyline) => intersectsContext(polyline.points))
                    .flatMap((polyline) => polyline.points),
                ...previewTexts
                    .filter((item) => item.x >= contextBox.minX && item.x <= contextBox.maxX &&
                    item.y >= contextBox.minY && item.y <= contextBox.maxY)
                    .map((item) => ({ x: item.x, y: item.y })),
                ...foregroundPoints,
            ];
            if (contextPoints.length >= 2) {
                planBounds = boundsFor(contextPoints);
            }
        }
        // For sanitary/electrical/thermal/fire drawings the route network can be a
        // thin corridor through a much larger floor plan. 2.3.7.1 derived the
        // default viewport from the detected route bounds, so an incomplete route
        // detection also cropped the architectural plan and made the mistake look
        // worse. Prefer the complete imported drawing for non-HVAC sheets; the
        // dedicated "Traseu" button still provides a tight network-only view.
        if (primaryDiscipline !== "hvac" && drawingPoints.length >= 2) {
            planBounds = drawingBounds;
        }
        return {
            bounds,
            planBounds,
            drawingBounds,
            background,
            texts: previewTexts,
            centerlines: lines,
            equipment: equipmentPoints,
            fittings: fittingPoints,
            unresolved: unresolvedPoints,
        };
    }
}
//# sourceMappingURL=vcad-analysis-service.js.map