import ts from 'typescript';
// Read literal data only. Source modules are never imported or evaluated.
export function literals(text:string){
 if(text.length>5_000_000)throw new Error('Source exceeds 5MB');
 const file=ts.createSourceFile('source.ts',text,ts.ScriptTarget.Latest,true);
 function read(n:ts.Node):unknown{
  if(ts.isStringLiteral(n)||ts.isNumericLiteral(n))return ts.isNumericLiteral(n)?Number(n.text):n.text;
  if(n.kind===ts.SyntaxKind.NullKeyword)return null;
  if(ts.isPrefixUnaryExpression(n)&&n.operator===ts.SyntaxKind.MinusToken&&ts.isNumericLiteral(n.operand))return -Number(n.operand.text);
  if(n.kind===ts.SyntaxKind.TrueKeyword)return true;if(n.kind===ts.SyntaxKind.FalseKeyword)return false;
  if(ts.isArrayLiteralExpression(n))return n.elements.map(read);
  if(ts.isObjectLiteralExpression(n)){const out:Record<string,unknown>=Object.create(null);for(const p of n.properties){if(!ts.isPropertyAssignment(p)||!p.name||ts.isComputedPropertyName(p.name))throw new Error('Non-literal property');const k=ts.isIdentifier(p.name)||ts.isStringLiteral(p.name)?p.name.text:'';if(!k||['__proto__','constructor','prototype'].includes(k)||k in out)throw new Error('Unsafe or duplicate key');out[k]=read(p.initializer);}return out;}
  throw new Error(`Non-literal source value: ${n.getText().slice(0,80)}`);
 }
 const result:Record<string,unknown>=Object.create(null);
 for(const s of file.statements)if(ts.isVariableStatement(s))for(const d of s.declarationList.declarations)if(ts.isIdentifier(d.name)&&d.initializer){try{result[d.name.text]=read(d.initializer);}catch(e){if(d.name.text==='algSet')throw e;/* Unsupported code remains unexecuted and unavailable to adapters. */}}
 return result;
}
