import ts from 'typescript';

export interface FunctionInfo {
  name: string;
  startLine: number;
  endLine: number;
  complexity: number;
}

const FUNCTION_LIKE_KINDS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.FunctionExpression,
  ts.SyntaxKind.ArrowFunction,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
  ts.SyntaxKind.Constructor,
]);

type FunctionLike =
  | ts.FunctionDeclaration
  | ts.FunctionExpression
  | ts.ArrowFunction
  | ts.MethodDeclaration
  | ts.GetAccessorDeclaration
  | ts.SetAccessorDeclaration
  | ts.ConstructorDeclaration;

function isFunctionLike(node: ts.Node): node is FunctionLike {
  return FUNCTION_LIKE_KINDS.has(node.kind);
}

function scriptKindForFile(filePath: string): ts.ScriptKind {
  if (filePath.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (filePath.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (filePath.endsWith('.js') || filePath.endsWith('.mjs') || filePath.endsWith('.cjs')) {
    return ts.ScriptKind.JS;
  }
  return ts.ScriptKind.TS;
}

export function createSourceFile(filePath: string, source: string): ts.SourceFile {
  return ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKindForFile(filePath),
  );
}

function classNameOf(node: ts.Node): string | undefined {
  let cursor: ts.Node | undefined = node.parent;
  while (cursor) {
    if (ts.isClassDeclaration(cursor) || ts.isClassExpression(cursor)) {
      return cursor.name?.text;
    }
    cursor = cursor.parent;
  }
  return undefined;
}

function propertyNameToString(name: ts.PropertyName | ts.BindingName): string | undefined {
  if (ts.isIdentifier(name) || ts.isPrivateIdentifier(name)) return name.text;
  if (ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  if (ts.isComputedPropertyName(name)) {
    const expr = name.expression;
    if (ts.isStringLiteral(expr) || ts.isNumericLiteral(expr)) return expr.text;
    if (ts.isIdentifier(expr)) return `[${expr.text}]`;
    return undefined;
  }
  return undefined;
}

function nameForFunctionLike(node: FunctionLike): string | undefined {
  if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) {
    if (node.name) return node.name.text;
  }

  if (ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node)) {
    const base = propertyNameToString(node.name);
    if (!base) return undefined;
    const cls = classNameOf(node);
    const prefix = ts.isGetAccessor(node) ? 'get ' : ts.isSetAccessor(node) ? 'set ' : '';
    return cls ? `${cls}.${prefix}${base}` : `${prefix}${base}`;
  }

  if (ts.isConstructorDeclaration(node)) {
    const cls = classNameOf(node);
    return cls ? `${cls}.constructor` : 'constructor';
  }

  // FunctionExpression / ArrowFunction with no own name — derive from parent.
  const parent = node.parent;
  if (!parent) return undefined;

  if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
    return parent.name.text;
  }
  if (ts.isPropertyDeclaration(parent)) {
    const base = propertyNameToString(parent.name);
    if (!base) return undefined;
    const cls = classNameOf(parent);
    return cls ? `${cls}.${base}` : base;
  }
  if (ts.isPropertyAssignment(parent)) {
    return propertyNameToString(parent.name);
  }
  if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    const left = parent.left;
    if (ts.isIdentifier(left)) return left.text;
    if (ts.isPropertyAccessExpression(left)) return left.name.text;
  }
  if (ts.isExportAssignment(parent)) {
    return 'default';
  }

  return undefined;
}

function lineOf(sf: ts.SourceFile, pos: number): number {
  return sf.getLineAndCharacterOfPosition(pos).line + 1;
}

function isLogicalDecisionToken(kind: ts.SyntaxKind): boolean {
  switch (kind) {
    case ts.SyntaxKind.AmpersandAmpersandToken:
    case ts.SyntaxKind.BarBarToken:
    case ts.SyntaxKind.QuestionQuestionToken:
    case ts.SyntaxKind.AmpersandAmpersandEqualsToken:
    case ts.SyntaxKind.BarBarEqualsToken:
    case ts.SyntaxKind.QuestionQuestionEqualsToken:
      return true;
    default:
      return false;
  }
}

function isDecisionPoint(node: ts.Node): boolean {
  switch (node.kind) {
    case ts.SyntaxKind.IfStatement:
    case ts.SyntaxKind.ConditionalExpression:
    case ts.SyntaxKind.WhileStatement:
    case ts.SyntaxKind.DoStatement:
    case ts.SyntaxKind.ForStatement:
    case ts.SyntaxKind.ForInStatement:
    case ts.SyntaxKind.ForOfStatement:
    case ts.SyntaxKind.CatchClause:
      return true;
    case ts.SyntaxKind.CaseClause:
      return true;
    case ts.SyntaxKind.BinaryExpression:
      return isLogicalDecisionToken((node as ts.BinaryExpression).operatorToken.kind);
    default:
      return false;
  }
}

export function cyclomaticComplexity(fn: FunctionLike): number {
  let count = 1;
  const body = fn.body;
  if (!body) return count;

  const visit = (node: ts.Node): void => {
    if (node !== fn && isFunctionLike(node)) return;
    if (isDecisionPoint(node)) count += 1;
    ts.forEachChild(node, visit);
  };
  visit(body);
  return count;
}

export function extractFunctions(source: string, filePath = 'source.ts'): FunctionInfo[] {
  const sf = createSourceFile(filePath, source);
  const out: FunctionInfo[] = [];

  const visit = (node: ts.Node): void => {
    if (isFunctionLike(node)) {
      const name = nameForFunctionLike(node);
      if (name) {
        out.push({
          name,
          startLine: lineOf(sf, node.getStart(sf)),
          endLine: lineOf(sf, node.getEnd()),
          complexity: cyclomaticComplexity(node),
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}
