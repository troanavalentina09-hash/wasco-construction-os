const STRAIGHT_TOLERANCE_DEG = 10;
const RIGHT_ANGLE_TOLERANCE_DEG = 12;
const WIDTH_EQUAL_TOLERANCE_RATIO = 0.08;
const MAX_ELBOW_WIDTH_DIFFERENCE_RATIO = 0.2;
const MAX_LOCAL_EXTENSION_FACTOR = 0.8;
export class DuctTopologyPieceDetector {
    detect(junctions, centerlines, assignments = []) {
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const assignmentByCenterlineId = this.bestAssignmentsByCenterline(assignments);
        const sectionProfiles = this.buildSectionProfiles(assignments);
        const result = [];
        let index = 1;
        for (const junction of junctions) {
            const pieces = this.detectJunction(junction, centerlineById, assignmentByCenterlineId, sectionProfiles, index);
            if (pieces.length ===
                0) {
                continue;
            }
            result.push(...pieces);
            index +=
                pieces.length;
        }
        return result;
    }
    detectJunction(junction, centerlineById, assignmentByCenterlineId, sectionProfiles, index) {
        if (junction.arms.length ===
            2) {
            const piece = this.detectTwoArmPiece(junction, centerlineById, assignmentByCenterlineId, sectionProfiles, index);
            return piece
                ? [piece]
                : [];
        }
        if (junction.arms.length ===
            3) {
            return this.detectThreeArmPiece(junction, centerlineById, assignmentByCenterlineId, sectionProfiles, index);
        }
        /*
         * FIX 3.6.13 - noduri CAD cu braț duplicat.
         *
         * În XREF-uri / polilinii explodate, același port al unui teu poate fi
         * reprezentat de două centerline-uri aproape suprapuse. Builderul vede
         * atunci 4 brațe, deși topologia fizică are doar 3. Versiunile vechi
         * abandonau orice nod 4+, pierzând teul complet.
         *
         * Colapsăm DOAR brațe cu aceeași direcție (nu direcții opuse). Un cross
         * real rămâne cu 4 direcții distincte și continuă să fie respins.
         */
        if (junction.arms.length > 3) {
            const canonicalArms = this.canonicalizeSameDirectionArms(junction.arms, assignmentByCenterlineId);
            if (canonicalArms.length === 3) {
                const canonicalJunction = {
                    ...junction,
                    arms: canonicalArms,
                    anglesDeg: this.pairAngles(canonicalArms),
                    canonicalizedRawArmCount: junction.arms.length,
                };
                return this.detectThreeArmPiece(canonicalJunction, centerlineById, assignmentByCenterlineId, sectionProfiles, index);
            }
        }
        return [];
    }
    detectTwoArmPiece(junction, centerlineById, assignmentByCenterlineId, sectionProfiles, index) {
        const first = junction.arms[0];
        const second = junction.arms[1];
        if (!first || !second) {
            return undefined;
        }
        const angle = junction.anglesDeg[0] ?? this.angleBetween(first.directionDeg, second.directionDeg);
        const sectionPair = this.resolveTwoArmSections(first, second, assignmentByCenterlineId, sectionProfiles, junction.systemId);
        const firstSection = sectionPair.first;
        const secondSection = sectionPair.second;
        const firstWidth = firstSection?.widthMm ?? Math.round(first.widthMm);
        const secondWidth = secondSection?.widthMm ?? Math.round(second.widthMm);
        const firstHeight = firstSection?.heightMm;
        const secondHeight = secondSection?.heightMm;
        const sectionConfidence = Math.min(firstSection?.confidence ?? junction.confidence, secondSection?.confidence ?? junction.confidence);
        /*
         * ==============================
         * RR - REDUCȚIE
         * ==============================
         */
        if (Math.abs(180 - angle) <= STRAIGHT_TOLERANCE_DEG) {
            const widthDifferenceRatio = this.widthDifferenceRatio(firstWidth, secondWidth);
            const widthDifferenceMm = Math.abs(firstWidth - secondWidth);
            const heightDifferenceMm = Number.isFinite(firstHeight) && Number.isFinite(secondHeight)
                ? Math.abs(firstHeight - secondHeight)
                : 0;
            const materialDimensionChange = Math.max(widthDifferenceMm, heightDifferenceMm) >= 50 ||
                widthDifferenceRatio >= WIDTH_EQUAL_TOLERANCE_RATIO;
            if (!materialDimensionChange) {
                return undefined;
            }
            /*
             * Dacă ambele porturi au secțiuni A×B rezolvate, schimbarea locală
             * de secțiune pe două axe coliniare este ea însăși dovadă puternică
             * de RR. Nu mai cerem ca lungimea centerline-ului să fie artificial
             * scurtă; vechiul isLocalJunction elimina reducerile reale desenate
             * între două tronsoane lungi.
             *
             * Fără două secțiuni rezolvate păstrăm guard-ul geometric vechi.
             */
            const sectionsResolved = Boolean(firstSection && secondSection &&
                Number.isFinite(firstSection.heightMm) && Number.isFinite(secondSection.heightMm));
            if (!sectionsResolved && !this.isLocalJunction(junction.arms)) {
                return undefined;
            }
            const parameters = {
                A: firstWidth,
                C: secondWidth,
            };
            if (Number.isFinite(firstHeight)) {
                parameters.B = Math.round(firstHeight);
            }
            if (Number.isFinite(secondHeight)) {
                parameters.D = Math.round(secondHeight);
            }
            return {
                id: `DP:${index}`,
                type: "reduction",
                code: "RR",
                label: "Reducție rectangulară",
                parameters,
                unit: "buc",
                quantity: 1,
                sourceEntityIds: this.sourceEntityIds(junction, centerlineById),
                sourceSystemId: junction.systemId,
                position: { ...junction.position },
                confidence: Number(Math.min(junction.confidence, sectionConfidence).toFixed(3)),
                evidence: [
                    `junction:${junction.id}`,
                    "2 axe coliniare",
                    `unghi ${Math.round(angle)}°`,
                    `lățime ${firstWidth} → ${secondWidth} mm`,
                    ...(Number.isFinite(firstHeight) && Number.isFinite(secondHeight)
                        ? [`secțiune ${firstWidth}x${Math.round(firstHeight)} → ${secondWidth}x${Math.round(secondHeight)} mm`]
                        : []),
                    ...(firstSection ? [`section-source-1:${firstSection.source}`] : []),
                    ...(secondSection ? [`section-source-2:${secondSection.source}`] : []),
                    "full-plan-recovery:two-arm-reduction",
                    `junction-point:${junction.position.x},${junction.position.y}`,
                    `centerline-1:${first.centerlineId}`,
                    `centerline-2:${second.centerlineId}`,
                    `port-1:${first.endpointPosition.x},${first.endpointPosition.y}`,
                    `port-2:${second.endpointPosition.x},${second.endpointPosition.y}`,
                    `direction-1:${first.directionDeg}`,
                    `direction-2:${second.directionDeg}`,
                    `extension-1:${first.extensionMm}mm`,
                    `extension-2:${second.extensionMm}mm`,
                ],
            };
        }
        /*
         * ==============================
         * RC - COT RECTANGULAR
         * ==============================
         */
        const nearRightAngle = Math.abs(90 - angle) <= RIGHT_ANGLE_TOLERANCE_DEG;
        if (!nearRightAngle) {
            return undefined;
        }
        const widthDifferenceRatio = this.widthDifferenceRatio(firstWidth, secondWidth);
        if (widthDifferenceRatio > MAX_ELBOW_WIDTH_DIFFERENCE_RATIO) {
            return undefined;
        }
        if (!this.isLocalJunction(junction.arms)) {
            return undefined;
        }
        /* Cotul rectangular păstrează înălțimea B. */
        if (Number.isFinite(firstHeight) && Number.isFinite(secondHeight) &&
            Math.abs(firstHeight - secondHeight) > 50) {
            return undefined;
        }
        const commonHeight = Number.isFinite(firstHeight)
            ? Math.round(firstHeight)
            : Number.isFinite(secondHeight)
                ? Math.round(secondHeight)
                : undefined;
        const parameters = {
            A1: firstWidth,
            A2: secondWidth,
            angle: Math.round(angle),
        };
        if (Number.isFinite(commonHeight)) {
            parameters.B = commonHeight;
        }
        return {
            id: `DP:${index}`,
            type: "rectangular-elbow",
            code: "RC",
            label: "Cot rectangular",
            parameters,
            unit: "buc",
            quantity: 1,
            sourceEntityIds: this.sourceEntityIds(junction, centerlineById),
            sourceSystemId: junction.systemId,
            position: { ...junction.position },
            confidence: Number(Math.min(junction.confidence, sectionConfidence).toFixed(3)),
            evidence: [
                `junction:${junction.id}`,
                "2 axe necoliniare",
                `unghi ${Math.round(angle)}°`,
                `lățimi ${firstWidth} / ${secondWidth} mm`,
                ...(Number.isFinite(commonHeight) ? [`B-comun:${commonHeight}`] : []),
                ...(firstSection ? [`section-source-1:${firstSection.source}`] : []),
                ...(secondSection ? [`section-source-2:${secondSection.source}`] : []),
                "full-plan-recovery:two-arm-elbow",
                `junction-point:${junction.position.x},${junction.position.y}`,
                `centerline-1:${first.centerlineId}`,
                `centerline-2:${second.centerlineId}`,
                `port-1:${first.endpointPosition.x},${first.endpointPosition.y}`,
                `port-2:${second.endpointPosition.x},${second.endpointPosition.y}`,
                `direction-1:${first.directionDeg}`,
                `direction-2:${second.directionDeg}`,
                `extension-1:${first.extensionMm}mm`,
                `extension-2:${second.extensionMm}mm`,
            ],
        };
    }
    detectThreeArmPiece(junction, centerlineById, assignmentByCenterlineId, sectionProfiles, index) {
        if (junction.anglesDeg.length !==
            3) {
            return [];
        }
        const arms = junction.arms;
        const mainPair = this.findOppositePair(arms);
        if (!mainPair) {
            return [];
        }
        const [firstMain, secondMain,] = mainPair;
        const branch = arms.find((arm) => arm !==
            firstMain &&
            arm !==
                secondMain);
        if (!branch) {
            return [];
        }
        const branchAngle1 = this.angleBetween(branch.directionDeg, firstMain.directionDeg);
        const branchAngle2 = this.angleBetween(branch.directionDeg, secondMain.directionDeg);
        const perpendicular = Math.abs(90 -
            branchAngle1) <=
            RIGHT_ANGLE_TOLERANCE_DEG &&
            Math.abs(90 -
                branchAngle2) <=
                RIGHT_ANGLE_TOLERANCE_DEG;
        if (!perpendicular) {
            return [];
        }
        /*
         * FIX 3.6.15 - tee topology is not a local-length primitive.
         *
         * A tee branch may continue as a long duct run; arm.extensionMm is the
         * continuation length, not the physical tee body length. Requiring a
         * short extension discarded real tees in full plans. Keep the physical
         * topology guard instead: a branch that is more than 2.25x wider than
         * the continuous main is a CAD crossing / duplicated construction line,
         * not a rectangular tee.
         */
        const maxMainGeometryWidth = Math.max(firstMain.widthMm, secondMain.widthMm);
        if (!Number.isFinite(maxMainGeometryWidth) || maxMainGeometryWidth < 80 ||
            !Number.isFinite(branch.widthMm) || branch.widthMm < 80 ||
            branch.widthMm > maxMainGeometryWidth * 2.25) {
            return [];
        }
        /*
         * FIX 3.6.12 - recuperare locală de secțiune la teu.
         *
         * În desenele reale, axa principală a teului este adesea o singură
         * centerline continuă. A și C primesc aceeași adnotare A×B, în timp ce
         * ramura D poate să nu aibă text propriu. În plan însă lățimea ramurii
         * este măsurabilă geometric, iar B este invariantul comun al RTE/RTR.
         *
         * Recuperăm DOAR când cel puțin două dintre cele trei porturi au o
         * secțiune rezolvată și toate înălțimile cunoscute sunt identice.
         * Portul lipsă primește A din lățimea geometrică a brațului și B din
         * invariantul comun. Nu propagăm dacă avem un singur racord cunoscut
         * sau dacă B-urile cunoscute se contrazic.
         */
        let resolvedSections = this.resolveThreeArmSections([
            { name: "A", arm: firstMain },
            { name: "C", arm: secondMain },
            { name: "D", arm: branch },
        ], assignmentByCenterlineId, sectionProfiles, junction.systemId);
        if (!resolvedSections) {
            resolvedSections = this.resolveThreeArmSectionsFromTopology([
                { name: "A", arm: firstMain },
                { name: "C", arm: secondMain },
                { name: "D", arm: branch },
            ], assignmentByCenterlineId, sectionProfiles, junction.systemId);
        }
        if (!resolvedSections) {
            return [];
        }
        const sections = resolvedSections.sections;
        const firstMainSection = resolvedSections.byName.get("A");
        const secondMainSection = resolvedSections.byName.get("C");
        const branchSection = resolvedSections.byName.get("D");
        if (!firstMainSection || !secondMainSection || !branchSection) {
            return [];
        }
        /*
         * INVARIANT RTE / RTR:
         *
         * Înălțimea B este comună celor trei racorduri.
         * Un teu poate fi redus pe A / C / D, dar B trebuie
         * să fie identic pe toate porturile.
         *
         * Dacă B diferă, nu inventăm reducții în corpul teului.
         * Joncțiunea rămâne UNRESOLVED pentru verificare.
         */
        const teeHeight = sections[0].heightMm;
        const sameHeight = sections.every((section) => section.heightMm ===
            teeHeight);
        if (!sameHeight) {
            return [];
        }
        const reduced = sections.some((section) => section.widthMm !==
            sections[0].widthMm);
        const confidence = Number(Math.min(junction.confidence, firstMainSection.confidence, secondMainSection.confidence, branchSection.confidence).toFixed(3));
        const sourceEntityIds = this.sourceEntityIds(junction, centerlineById);
        /*
         * FIX 3.6.11:
         * Pe o axă principală continuă, builderul topologic poate raporta endpoint-ul
         * exact în nod (extension=0). Acela NU este portul fizic al teului.
         * Construim o limită locală deterministă pe fiecare braț, folosind direcția
         * topologică și dimensiunile racordurilor. Viewerul poate astfel decupa
         * corpul teului fără să coloreze canalul vecin și fără porturi A/C colapsate.
         */
        const mainBoundaryMm = Math.max(120, Math.min(850, sections[2].widthMm / 2));
        const branchBoundaryMm = Math.max(120, Math.min(850, Math.max(sections[0].widthMm, sections[1].widthMm) / 2));
        const firstMainPort = this.localBoundaryPort(junction.position, firstMain, mainBoundaryMm);
        const secondMainPort = this.localBoundaryPort(junction.position, secondMain, mainBoundaryMm);
        const branchPort = this.localBoundaryPort(junction.position, branch, branchBoundaryMm);
        return [
            {
                id: `DP:${index}`,
                type: reduced
                    ? "reduced-tee"
                    : "tee",
                code: reduced
                    ? "RTR"
                    : "RTE",
                label: reduced
                    ? "Teu redus rectangular"
                    : "Teu rectangular",
                parameters: {
                    A: sections[0].widthMm,
                    B: teeHeight,
                    C: sections[1].widthMm,
                    D: sections[2].widthMm,
                },
                unit: "buc",
                quantity: 1,
                sourceEntityIds,
                sourceSystemId: junction.systemId,
                position: { ...junction.position },
                confidence,
                evidence: [
                    `junction:${junction.id}`,
                    "3 brațe",
                    ...(junction.canonicalizedRawArmCount ? [`canonicalized-arms:${junction.canonicalizedRawArmCount}->3`] : []),
                    "ax principal coliniar",
                    "ramificație perpendiculară",
                    ...sections.map((section) => `racord-${section.name}:${section.widthMm}x${section.heightMm}`),
                    `B-comun:${teeHeight}`,
                    ...sections.map((section) => `section-source-${section.name}:${section.source}`),
                    `junction-point:${junction.position.x},${junction.position.y}`,
                    `centerline-A:${firstMain.centerlineId}`,
                    `centerline-C:${secondMain.centerlineId}`,
                    `centerline-D:${branch.centerlineId}`,
                    `port-A:${firstMainPort.point.x},${firstMainPort.point.y}`,
                    `port-C:${secondMainPort.point.x},${secondMainPort.point.y}`,
                    `port-D:${branchPort.point.x},${branchPort.point.y}`,
                    `port-source-A:${firstMainPort.source}`,
                    `port-source-C:${secondMainPort.source}`,
                    `port-source-D:${branchPort.source}`,
                    `direction-A:${firstMain.directionDeg}`,
                    `direction-C:${secondMain.directionDeg}`,
                    `direction-D:${branch.directionDeg}`,
                    `extension-A:${firstMain.extensionMm}mm`,
                    `extension-C:${secondMain.extensionMm}mm`,
                    `extension-D:${branch.extensionMm}mm`,
                    reduced
                        ? "tip:RTR"
                        : "tip:RTE",
                ],
            },
        ];
    }
    resolveTwoArmSections(first, second, assignmentByCenterlineId, sectionProfiles, systemId) {
        const resolve = (arm) => {
            const assignment = assignmentByCenterlineId.get(arm.centerlineId);
            if (assignment && assignment.confidence >= 0.4) {
                return {
                    widthMm: Math.round(assignment.widthMm),
                    heightMm: Math.round(assignment.heightMm),
                    confidence: assignment.confidence,
                    source: `assignment:${assignment.annotationId}`,
                };
            }
            const profile = this.findSectionProfile(sectionProfiles, systemId, arm.widthMm);
            if (profile) {
                return {
                    widthMm: Math.round(arm.widthMm),
                    heightMm: Math.round(profile.heightMm),
                    confidence: profile.confidence,
                    source: "system-section-profile",
                };
            }
            return undefined;
        };
        let firstSection = resolve(first);
        let secondSection = resolve(second);
        /*
         * Pentru coturi și reduceri cu un singur text A×B, înălțimea poate fi
         * propagată către portul vecin numai în același sistem. Lățimea rămâne
         * întotdeauna geometria acelui port; nu copiem A-ul donorului.
         */
        if (firstSection && !secondSection) {
            secondSection = {
                widthMm: Math.round(second.widthMm),
                heightMm: firstSection.heightMm,
                confidence: Number(Math.max(0.42, Math.min(0.72, firstSection.confidence * 0.76)).toFixed(3)),
                source: "topology-width+peer-height",
            };
        }
        else if (secondSection && !firstSection) {
            firstSection = {
                widthMm: Math.round(first.widthMm),
                heightMm: secondSection.heightMm,
                confidence: Number(Math.max(0.42, Math.min(0.72, secondSection.confidence * 0.76)).toFixed(3)),
                source: "topology-width+peer-height",
            };
        }
        return { first: firstSection, second: secondSection };
    }
    canonicalizeSameDirectionArms(arms, assignmentByCenterlineId) {
        const groups = [];
        const SAME_DIRECTION_TOLERANCE_DEG = 8;
        for (const arm of arms) {
            const group = groups.find((candidate) => this.angleBetween(candidate[0].directionDeg, arm.directionDeg) <= SAME_DIRECTION_TOLERANCE_DEG);
            if (group) {
                group.push(arm);
            }
            else {
                groups.push([arm]);
            }
        }
        return groups.map((group) => [...group].sort((first, second) => {
            const firstAssignment = assignmentByCenterlineId.get(first.centerlineId);
            const secondAssignment = assignmentByCenterlineId.get(second.centerlineId);
            const assignmentDelta = (secondAssignment?.confidence ?? 0) - (firstAssignment?.confidence ?? 0);
            if (Math.abs(assignmentDelta) > 0.001) {
                return assignmentDelta;
            }
            const extensionDelta = (first.extensionMm ?? Number.POSITIVE_INFINITY) - (second.extensionMm ?? Number.POSITIVE_INFINITY);
            if (Math.abs(extensionDelta) > 0.001) {
                return extensionDelta;
            }
            return Math.abs(first.widthMm) - Math.abs(second.widthMm);
        })[0]);
    }
    pairAngles(arms) {
        const result = [];
        for (let i = 0; i < arms.length; i++) {
            for (let j = i + 1; j < arms.length; j++) {
                result.push(this.angleBetween(arms[i].directionDeg, arms[j].directionDeg));
            }
        }
        return result;
    }
    resolveThreeArmSections(namedArms, assignmentByCenterlineId, sectionProfiles, systemId) {
        const known = namedArms.map(({ name, arm }) => {
            const assignment = assignmentByCenterlineId.get(arm.centerlineId);
            if (assignment && assignment.confidence >= 0.45) {
                return { name, arm, assignment, profile: undefined };
            }
            const profile = this.findSectionProfile(sectionProfiles, systemId, arm.widthMm);
            return { name, arm, assignment: undefined, profile };
        });
        const resolved = known.filter((item) => item.assignment || item.profile);
        if (resolved.length < 2) {
            return undefined;
        }
        const localAssignmentCount = known.filter((item) => item.assignment).length;
        if (localAssignmentCount === 0 && resolved.length < 3) {
            return undefined;
        }
        const knownHeights = [...new Set(resolved.map((item) => Math.round((item.assignment ?? item.profile).heightMm)))];
        if (knownHeights.length !== 1) {
            return undefined;
        }
        const commonHeight = knownHeights[0];
        if (!Number.isFinite(commonHeight) || commonHeight < 80 || commonHeight > 5000) {
            return undefined;
        }
        const sections = [];
        const byName = new Map();
        for (const item of known) {
            if (item.assignment) {
                const section = {
                    name: item.name,
                    arm: item.arm,
                    widthMm: Math.round(item.assignment.widthMm),
                    heightMm: Math.round(item.assignment.heightMm),
                    confidence: item.assignment.confidence,
                    source: `assignment:${item.assignment.annotationId}`,
                };
                sections.push(section);
                byName.set(item.name, section);
                continue;
            }
            const geometryWidth = Math.round(item.arm.widthMm);
            if (!Number.isFinite(geometryWidth) || geometryWidth < 80 || geometryWidth > 5000) {
                return undefined;
            }
            const donor = item.profile;
            if (!donor) {
                const donorConfidence = Math.min(...resolved.filter((entry) => entry.assignment).map((entry) => entry.assignment.confidence));
                if (!Number.isFinite(donorConfidence)) {
                    return undefined;
                }
                const section = {
                    name: item.name,
                    arm: item.arm,
                    widthMm: geometryWidth,
                    heightMm: commonHeight,
                    confidence: Number(Math.max(0.45, Math.min(0.76, donorConfidence * 0.78)).toFixed(3)),
                    source: "topology-width+common-height",
                };
                sections.push(section);
                byName.set(item.name, section);
                continue;
            }
            const section = {
                name: item.name,
                arm: item.arm,
                widthMm: geometryWidth,
                heightMm: commonHeight,
                confidence: donor.confidence,
                source: "system-section-profile",
            };
            sections.push(section);
            byName.set(item.name, section);
        }
        return { sections, byName };
    }
    resolveThreeArmSectionsFromTopology(namedArms, assignmentByCenterlineId, sectionProfiles, systemId) {
        /*
         * Full-plan fallback for a physically unambiguous 3-arm tee.
         *
         * We do not fabricate a section from the requested result count. At
         * least one trusted section profile/assignment must exist in the same
         * system. Widths are snapped only to observed same-system profiles; a
         * common height is accepted only when the selected profiles agree.
         */
        const rows = namedArms.map(({ name, arm }) => {
            const assignment = assignmentByCenterlineId.get(arm.centerlineId);
            const trustedAssignment = assignment && assignment.confidence >= 0.55
                ? assignment
                : undefined;
            const profile = this.findNearestObservedSectionProfile(sectionProfiles, systemId, arm.widthMm);
            return { name, arm, assignment: trustedAssignment, profile };
        });
        const evidenceRows = rows.filter((row) => row.assignment || row.profile);
        if (evidenceRows.length === 0) {
            return undefined;
        }
        /* Prefer an assignment whose nominal width is geometrically plausible;
         * otherwise prefer the observed system profile nearest the arm width. */
        const chosen = rows.map((row) => {
            const geom = Math.round(row.arm.widthMm);
            const assignmentDiff = row.assignment
                ? Math.abs(row.assignment.widthMm - geom)
                : Number.POSITIVE_INFINITY;
            const profileDiff = row.profile
                ? Math.abs(row.profile.widthMm - geom)
                : Number.POSITIVE_INFINITY;
            if (row.assignment && (assignmentDiff <= Math.max(160, geom * 0.24) || assignmentDiff <= profileDiff)) {
                return { ...row, sourceRow: row.assignment, source: `assignment:${row.assignment.annotationId}`, widthMm: Math.round(row.assignment.widthMm), heightMm: Math.round(row.assignment.heightMm), confidence: row.assignment.confidence };
            }
            if (row.profile) {
                return { ...row, sourceRow: row.profile, source: "system-section-profile:topology-fallback", widthMm: Math.round(row.profile.widthMm), heightMm: Math.round(row.profile.heightMm), confidence: Math.min(0.68, row.profile.confidence) };
            }
            return undefined;
        });
        const known = chosen.filter(Boolean);
        if (known.length === 0) {
            return undefined;
        }
        const heightCounts = new Map();
        for (const row of known) {
            const entry = heightCounts.get(row.heightMm) ?? { count: 0, confidence: 0 };
            entry.count += 1;
            entry.confidence = Math.max(entry.confidence, row.confidence);
            heightCounts.set(row.heightMm, entry);
        }
        const heightRanking = [...heightCounts.entries()].sort((a, b) => b[1].count - a[1].count || b[1].confidence - a[1].confidence);
        const commonHeight = heightRanking[0]?.[0];
        if (!Number.isFinite(commonHeight)) {
            return undefined;
        }
        const sections = [];
        const byName = new Map();
        for (let index = 0; index < rows.length; index++) {
            const row = rows[index];
            const picked = chosen[index];
            let section;
            if (picked && picked.heightMm === commonHeight) {
                section = {
                    name: row.name, arm: row.arm, widthMm: picked.widthMm, heightMm: commonHeight,
                    confidence: Number(Math.max(0.45, Math.min(0.68, picked.confidence)).toFixed(3)),
                    source: picked.source,
                };
            }
            else {
                const sameHeightProfiles = sectionProfiles
                    .filter((profile) => profile.systemId === systemId && profile.heightMm === commonHeight)
                    .sort((first, second) => Math.abs(first.widthMm - row.arm.widthMm) - Math.abs(second.widthMm - row.arm.widthMm) || second.samples - first.samples);
                const profile = sameHeightProfiles[0];
                if (!profile) {
                    return undefined;
                }
                section = {
                    name: row.name, arm: row.arm, widthMm: Math.round(profile.widthMm), heightMm: commonHeight,
                    confidence: Number(Math.max(0.45, Math.min(0.62, profile.confidence * 0.9)).toFixed(3)),
                    source: "system-section-profile:common-height",
                };
            }
            sections.push(section);
            byName.set(row.name, section);
        }
        return { sections, byName };
    }
    findNearestObservedSectionProfile(profiles, systemId, geometryWidthMm) {
        const candidates = profiles
            .filter((profile) => profile.systemId === systemId)
            .map((profile) => ({ profile, diff: Math.abs(profile.widthMm - geometryWidthMm) }))
            .sort((first, second) => first.diff - second.diff || second.profile.samples - first.profile.samples || second.profile.confidence - first.profile.confidence);
        const best = candidates[0];
        if (!best) {
            return undefined;
        }
        const tolerance = Math.max(180, Math.min(650, geometryWidthMm * 0.5));
        if (best.diff > tolerance) {
            return undefined;
        }
        const second = candidates[1];
        if (second && Math.abs(second.diff - best.diff) < 30 && second.profile.heightMm !== best.profile.heightMm && second.profile.samples >= best.profile.samples) {
            return undefined;
        }
        return best.profile;
    }
    buildSectionProfiles(assignments) {
        const groups = new Map();
        for (const assignment of assignments) {
            if (!assignment || assignment.confidence < 0.6) {
                continue;
            }
            const width = Math.round(assignment.widthMm);
            const height = Math.round(assignment.heightMm);
            if (!Number.isFinite(width) || !Number.isFinite(height)) {
                continue;
            }
            const key = `${assignment.systemId}::${width}`;
            const rows = groups.get(key) ?? [];
            rows.push({ heightMm: height, confidence: assignment.confidence });
            groups.set(key, rows);
        }
        const profiles = [];
        for (const [key, rows] of groups) {
            const [systemId, widthText] = key.split("::");
            const counts = new Map();
            for (const row of rows) {
                const current = counts.get(row.heightMm) ?? { count: 0, confidence: 0 };
                current.count += 1;
                current.confidence = Math.max(current.confidence, row.confidence);
                counts.set(row.heightMm, current);
            }
            const ranked = [...counts.entries()].sort((a, b) => b[1].count - a[1].count || b[1].confidence - a[1].confidence);
            const best = ranked[0];
            const second = ranked[1];
            if (!best) {
                continue;
            }
            if (second && best[1].count === second[1].count && Math.abs(best[1].confidence - second[1].confidence) < 0.12) {
                continue;
            }
            profiles.push({
                systemId,
                widthMm: Number(widthText),
                heightMm: best[0],
                confidence: Number(Math.min(0.78, best[1].confidence * 0.8).toFixed(3)),
                samples: best[1].count,
            });
        }
        return profiles;
    }
    findSectionProfile(profiles, systemId, geometryWidthMm) {
        const tolerance = Math.max(40, geometryWidthMm * 0.1);
        const candidates = profiles
            .filter((profile) => profile.systemId === systemId && Math.abs(profile.widthMm - geometryWidthMm) <= tolerance)
            .sort((first, second) => Math.abs(first.widthMm - geometryWidthMm) - Math.abs(second.widthMm - geometryWidthMm) || second.confidence - first.confidence);
        const best = candidates[0];
        const second = candidates[1];
        if (!best) {
            return undefined;
        }
        if (second && Math.abs(best.widthMm - geometryWidthMm) === Math.abs(second.widthMm - geometryWidthMm) && best.heightMm !== second.heightMm) {
            return undefined;
        }
        return best;
    }
    bestAssignmentsByCenterline(assignments) {
        const result = new Map();
        for (const assignment of assignments) {
            const current = result.get(assignment.centerlineId);
            if (current &&
                current.confidence >=
                    assignment.confidence) {
                continue;
            }
            result.set(assignment.centerlineId, assignment);
        }
        return result;
    }
    findOppositePair(arms) {
        let best;
        let bestDeviation = Number.POSITIVE_INFINITY;
        for (let i = 0; i < arms.length; i++) {
            for (let j = i + 1; j < arms.length; j++) {
                const first = arms[i];
                const second = arms[j];
                if (!first ||
                    !second) {
                    continue;
                }
                const angle = this.angleBetween(first.directionDeg, second.directionDeg);
                const deviation = Math.abs(180 -
                    angle);
                if (deviation >
                    STRAIGHT_TOLERANCE_DEG) {
                    continue;
                }
                if (deviation <
                    bestDeviation) {
                    bestDeviation =
                        deviation;
                    best = [
                        first,
                        second,
                    ];
                }
            }
        }
        return best;
    }
    localBoundaryPort(origin, arm, fallbackMm) {
        const dx = arm.endpointPosition.x -
            origin.x;
        const dy = arm.endpointPosition.y -
            origin.y;
        const endpointDistance = Math.hypot(dx, dy);
        const maxMeaningfulDistance = Math.max(250, fallbackMm *
            1.8, arm.widthMm *
            1.2);
        if (endpointDistance >
            25 &&
            endpointDistance <=
                maxMeaningfulDistance) {
            return {
                point: { ...arm.endpointPosition },
                source: "topology-endpoint",
            };
        }
        const radians = arm.directionDeg *
            Math.PI /
            180;
        return {
            point: {
                x: origin.x -
                    Math.cos(radians) *
                        fallbackMm,
                y: origin.y -
                    Math.sin(radians) *
                        fallbackMm,
            },
            source: "synthetic-local-boundary",
        };
    }
    isLocalJunction(arms) {
        for (const arm of arms) {
            const allowed = Math.max(150, arm.widthMm *
                MAX_LOCAL_EXTENSION_FACTOR);
            if (arm.extensionMm >
                allowed) {
                return false;
            }
        }
        return true;
    }
    widthDifferenceRatio(first, second) {
        return (Math.abs(first -
            second) /
            Math.max(first, second, 1));
    }
    angleBetween(first, second) {
        const difference = Math.abs(first -
            second) %
            360;
        return Math.min(difference, 360 -
            difference);
    }
    sourceEntityIds(junction, centerlineById) {
        const result = new Set();
        for (const arm of junction.arms) {
            const centerline = centerlineById.get(arm.centerlineId);
            if (!centerline) {
                continue;
            }
            for (const entityId of centerline.sourceEntityIds) {
                result.add(entityId);
            }
        }
        return [
            ...result,
        ];
    }
}
//# sourceMappingURL=duct-topology-piece-detector.js.map