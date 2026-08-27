import assert from 'node:assert/strict';
import { diffDxf, dxfToSvg } from '../lib/technical/dxf.ts';
import { diffIfc, parseIfc } from '../lib/technical/ifc.ts';
import { createZip } from '../lib/technical/zip.ts';
import { readZip } from '../lib/technical/unzip.ts';

const dxf=(x2)=>`0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nHVAC\n10\n0\n20\n0\n11\n${x2}\n21\n0\n0\nENDSEC\n0\nEOF\n`;
const dd=diffDxf(dxf(100),dxf(130));
assert.ok(Array.isArray(dd.changes));
assert.ok(dd.changes.length>=1,'DXF diff must detect geometry change');
const svg=dxfToSvg(dxf(100));
assert.ok(svg.svg.includes('<svg'));

const ifcA=`ISO-10303-21;\nDATA;\n#1=IFCPROJECT('P1',$,'Project',$,$,$,$,$);\n#2=IFCFLOWTERMINAL('ASSET-1',$,'Fan 01',$,$,$,$,$);\nENDSEC;\nEND-ISO-10303-21;`;
const ifcB=`ISO-10303-21;\nDATA;\n#1=IFCPROJECT('P1',$,'Project',$,$,$,$,$);\n#2=IFCFLOWTERMINAL('ASSET-1',$,'Fan 01 revised',$,$,$,$,$);\n#3=IFCFLOWTERMINAL('ASSET-2',$,'Fan 02',$,$,$,$,$);\nENDSEC;\nEND-ISO-10303-21;`;
assert.ok(parseIfc(ifcA).length>=2);
const id=diffIfc(ifcA,ifcB);
assert.ok(id.changes.some((x)=>x.change_type==='added'||x.change_type==='modified'),'IFC diff must detect semantic change');

const zip=createZip([{name:'bcf.version',data:Buffer.from('<?xml version="1.0"?><Version VersionId="3.0"/>')},{name:'topic/markup.bcf',data:Buffer.from('<Markup><Topic Guid="11111111-1111-1111-1111-111111111111"><Title>Issue test</Title><Description>Test BCF</Description></Topic></Markup>')}]);
const entries=readZip(zip);
const entry=(name)=>entries.find((x)=>x.name===name)?.data;
assert.equal(entry('bcf.version')?.toString('utf8').includes('3.0'),true);
assert.equal(entry('topic/markup.bcf')?.toString('utf8').includes('Issue test'),true);
console.log('Construction intelligence engines: PASS');
