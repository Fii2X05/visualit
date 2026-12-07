<?php

declare(strict_types=1);

require __DIR__ . '/vendor/autoload.php';

use PhpParser\Error;
use PhpParser\Node;
use PhpParser\NodeTraverser;
use PhpParser\NodeVisitorAbstract;
use PhpParser\ParserFactory;

if ($argc < 2) {
    fwrite(STDERR, json_encode(['error' => 'Path target file atau direktori tidak diberikan.']) . PHP_EOL);
    exit(1);
}

$targetPath = realpath($argv[1]);
if ($targetPath === false) {
    fwrite(STDERR, json_encode(['error' => 'Path tidak ditemukan: ' . $argv[1]]) . PHP_EOL);
    exit(1);
}

$excludedDirs = [
    'vendor',
    'storage',
    'node_modules',
    '.git',
    'bootstrap',
    'config',
    'database',
    'tests',
    'resources',
];

// Kumpulkan file .php pada cakupan kode aplikasi & rute
$phpFiles = [];
if (is_file($targetPath)) {
    $phpFiles[] = $targetPath;
} else {
    $dirIterator = new RecursiveDirectoryIterator(
        $targetPath,
        FilesystemIterator::SKIP_DOTS | FilesystemIterator::FOLLOW_SYMLINKS
    );

    $filterIterator = new RecursiveCallbackFilterIterator(
        $dirIterator,
        function (SplFileInfo $current) use ($excludedDirs): bool {
            if ($current->isDir()) {
                return !in_array(strtolower($current->getFilename()), $excludedDirs, true);
            }
            return $current->isFile() && strtolower($current->getExtension()) === 'php';
        }
    );

    $iterator = new RecursiveIteratorIterator(
        $filterIterator,
        RecursiveIteratorIterator::SELF_FIRST,
        RecursiveIteratorIterator::CATCH_GET_CHILD
    );

    foreach ($iterator as $file) {
        if ($file->isFile() && strtolower($file->getExtension()) === 'php') {
            $phpFiles[] = $file->getPathname();
        }
    }
}

$parser = (new ParserFactory())->createForNewestSupportedVersion();
$symbols = [];

$ignoredMethods = [
    '__construct',
    '__destruct',
    '__call',
    '__callstatic',
    '__get',
    '__set',
    '__isset',
    '__unset',
    '__tostring',
    '__debuginfo',
    '__sleep',
    '__wakeup',
    '__serialize',
    '__unserialize',
    'boot',
    'booted',
    'casts',
    'definition',
    'up',
    'down',
    'run',
    'register',
    'schedule',
    'commands',
    'broadcaston',
    'via',
    'tomail',
    'toarray',
];

foreach ($phpFiles as $filePath) {
    $code = @file_get_contents($filePath);
    if ($code === false) {
        continue;
    }

    try {
        $ast = $parser->parse($code);
        if ($ast === null) {
            continue;
        }

        $normalizedPath = str_replace('\\', '/', $filePath);
        $isRouteFile = str_contains(strtolower($normalizedPath), '/routes/');

        $visitor = new class($filePath, $ignoredMethods, $isRouteFile) extends NodeVisitorAbstract {
            public array $extracted = [];
            private string $filePath;
            private array $ignoredMethods;
            private bool $isRouteFile;
            private string $currentNamespace = '';
            private ?string $currentClass = null;
            private ?array $currentMethod = null;
            private array $useAliases = [];
            private array $propertyTypes = [];

            /** @var array<int, string[]> Stack middleware aktif per scope Closure grup rute */
            private array $middlewareStack = [[]];
            /** @var array<int, string[]> Pemetaan spl_object_id(Closure) => daftar middleware untuk grup */
            private array $pendingGroupMiddlewares = [];
            /** @var array<int, string[]> Pemetaan spl_object_id(Closure) => daftar middleware yang dicabut */
            private array $pendingExcludedMiddlewares = [];
            /** @var array<int, bool> Menandai call node yang sudah diproses agar tidak ganda */
            private array $processedRouteNodes = [];
            /** @var array<int, array{type: string, target: string, line: int}> */
            private array $guardedRouteMappings = [];

            public function __construct(string $filePath, array $ignoredMethods, bool $isRouteFile)
            {
                $this->filePath = $filePath;
                $this->ignoredMethods = $ignoredMethods;
                $this->isRouteFile = $isRouteFile;
            }

            private function resolveClassName(string $name): string
            {
                $clean = ltrim($name, '\\');
                if (str_starts_with($name, '\\')) {
                    return $clean;
                }

                $parts = explode('\\', $clean);
                $first = $parts[0];
                if (isset($this->useAliases[$first])) {
                    $parts[0] = $this->useAliases[$first];
                    return implode('\\', $parts);
                }

                return $this->currentNamespace !== ''
                    ? $this->currentNamespace . '\\' . $clean
                    : $clean;
            }

            /**
             * Ekstrak daftar nama middleware dari argumen string, array, atau ClassConstFetch.
             * @return string[]
             */
            private function parseMiddlewareArg(Node $expr): array
            {
                $items = [];
                if ($expr instanceof Node\Scalar\String_) {
                    $items[] = $expr->value;
                } elseif ($expr instanceof Node\Expr\ClassConstFetch && $expr->class instanceof Node\Name) {
                    $items[] = $expr->class->getLast();
                } elseif ($expr instanceof Node\Expr\Array_) {
                    foreach ($expr->items as $item) {
                        if ($item !== null) {
                            array_push($items, ...$this->parseMiddlewareArg($item->value));
                        }
                    }
                }
                return $items;
            }

            private function isAuthMiddleware(string $mw): bool
            {
                $m = strtolower(trim($mw));
                if ($m === '' || $m === 'web' || $m === 'api' || str_starts_with($m, 'throttle')) {
                    return false;
                }

                $authKeywords = [
                    'auth',
                    'sanctum',
                    'passport',
                    'verified',
                    'can:',
                    'canany:',
                    'role:',
                    'permission:',
                    'role_or_permission:',
                    'admin',
                    'guard',
                    'acl',
                ];

                foreach ($authKeywords as $kw) {
                    if ($m === $kw || str_starts_with($m, $kw) || str_contains($m, 'auth') || str_contains($m, 'admin')) {
                        return true;
                    }
                }

                return false;
            }

            /**
             * Telusuri rantai pemanggilan Route (baik MethodCall maupun StaticCall) untuk mengumpulkan
             * seluruh middleware pada rantai tersebut serta endpoint rutenya.
             */
            private function inspectRouteChain(Node $node): void
            {
                if (!($node instanceof Node\Expr\MethodCall) && !($node instanceof Node\Expr\StaticCall)) {
                    return;
                }

                $chain = [];
                $curr = $node;
                $isRouteRoot = false;

                while ($curr instanceof Node\Expr\MethodCall || $curr instanceof Node\Expr\StaticCall) {
                    $this->processedRouteNodes[spl_object_id($curr)] = true;
                    $chain[] = $curr;

                    if ($curr instanceof Node\Expr\StaticCall) {
                        if ($curr->class instanceof Node\Name && strtolower($curr->class->getLast()) === 'route') {
                            $isRouteRoot = true;
                        }
                        break;
                    }
                    $curr = $curr->var;
                }

                if (!$isRouteRoot) {
                    return;
                }

                // Urutkan dari akar Route::... ke ujung rantai ->group(...) / ->middleware(...)
                $chain = array_reverse($chain);

                $chainMiddlewares = [];
                $chainExcluded = [];
                $groupClosures = [];
                $routeActions = [];

                foreach ($chain as $callNode) {
                    if (!($callNode->name instanceof Node\Identifier)) {
                        continue;
                    }
                    $fn = strtolower($callNode->name->toString());

                    if ($fn === 'middleware') {
                        foreach ($callNode->args as $arg) {
                            array_push($chainMiddlewares, ...$this->parseMiddlewareArg($arg->value));
                        }
                    } elseif ($fn === 'withoutmiddleware') {
                        foreach ($callNode->args as $arg) {
                            array_push($chainExcluded, ...$this->parseMiddlewareArg($arg->value));
                        }
                    } elseif ($fn === 'group') {
                        foreach ($callNode->args as $arg) {
                            if ($arg->value instanceof Node\Expr\Array_) {
                                foreach ($arg->value->items as $item) {
                                    if (
                                        $item !== null &&
                                        $item->key instanceof Node\Scalar\String_ &&
                                        strtolower($item->key->value) === 'middleware'
                                    ) {
                                        array_push($chainMiddlewares, ...$this->parseMiddlewareArg($item->value));
                                    }
                                }
                            } elseif ($arg->value instanceof Node\Expr\Closure || $arg->value instanceof Node\Expr\ArrowFunction) {
                                $groupClosures[] = $arg->value;
                            }
                        }
                    } elseif (in_array($fn, ['get', 'post', 'put', 'patch', 'delete', 'options', 'any', 'match', 'resource', 'apiresource'], true)) {
                        $isResource = ($fn === 'resource' || $fn === 'apiresource');
                        foreach ($callNode->args as $arg) {
                            $extracted = $this->extractRouteTargets($arg->value, $isResource);
                            foreach ($extracted as $target) {
                                $routeActions[] = ['target' => $target, 'line' => $callNode->getStartLine()];
                            }
                        }
                    }
                }

                // Jika rantai ini membuka grup Closure, daftarkan middleware-nya ke Closure terkait
                if (!empty($groupClosures)) {
                    foreach ($groupClosures as $closureNode) {
                        $cid = spl_object_id($closureNode);
                        $this->pendingGroupMiddlewares[$cid] = array_values(array_unique(array_merge(
                            $this->pendingGroupMiddlewares[$cid] ?? [],
                            $chainMiddlewares
                        )));
                        $this->pendingExcludedMiddlewares[$cid] = array_values(array_unique(array_merge(
                            $this->pendingExcludedMiddlewares[$cid] ?? [],
                            $chainExcluded
                        )));
                    }
                }

                // Gabungkan middleware dari scope luar + rantai saat ini, dikurangi withoutMiddleware
                $activeScope = end($this->middlewareStack) ?: [];
                $effective = array_diff(
                    array_unique(array_merge($activeScope, $chainMiddlewares)),
                    $chainExcluded
                );

                $authMiddlewares = array_values(array_filter($effective, fn (string $mw) => $this->isAuthMiddleware($mw)));

                if (!empty($routeActions) && !empty($authMiddlewares)) {
                    $mwLabel = implode(', ', $authMiddlewares);
                    foreach ($routeActions as $act) {
                        $this->guardedRouteMappings[] = [
                            'type' => 'route_guard',
                            'target' => $act['target'] . '|' . $mwLabel,
                            'line' => $act['line'],
                        ];
                    }
                }
            }

            /**
             * @return string[]
             */
            private function extractRouteTargets(Node $argNode, bool $isResource): array
            {
                $targets = [];

                // Format: [UserController::class, 'update']
                if ($argNode instanceof Node\Expr\Array_ && count($argNode->items) >= 2) {
                    $firstItem = $argNode->items[0]?->value;
                    $secondItem = $argNode->items[1]?->value;

                    if (
                        $firstItem instanceof Node\Expr\ClassConstFetch &&
                        $firstItem->class instanceof Node\Name &&
                        $secondItem instanceof Node\Scalar\String_
                    ) {
                        $ctrlFqcn = $this->resolveClassName($firstItem->class->toString());
                        $targets[] = $ctrlFqcn . '::' . $secondItem->value;
                    }
                }

                // Format: Route::resource('users', UserController::class) atau invokable controller
                if ($argNode instanceof Node\Expr\ClassConstFetch && $argNode->class instanceof Node\Name) {
                    $ctrlFqcn = $this->resolveClassName($argNode->class->toString());
                    $targets[] = $isResource ? ($ctrlFqcn . '::*') : ($ctrlFqcn . '::__invoke');
                }

                // Format: 'UserController@update'
                if ($argNode instanceof Node\Scalar\String_ && str_contains($argNode->value, '@')) {
                    [$ctrl, $method] = explode('@', $argNode->value, 2);
                    $ctrlFqcn = $this->resolveClassName($ctrl);
                    $targets[] = $ctrlFqcn . '::' . $method;
                }

                return $targets;
            }

            public function enterNode(Node $node)
            {
                if ($node instanceof Node\Stmt\Namespace_) {
                    $this->currentNamespace = $node->name ? $node->name->toString() : '';
                    $this->useAliases = [];
                }

                if ($node instanceof Node\Stmt\Use_) {
                    foreach ($node->uses as $use) {
                        $alias = $use->alias ? $use->alias->toString() : $use->name->getLast();
                        $this->useAliases[$alias] = $use->name->toString();
                    }
                }

                if ($this->isRouteFile) {
                    if (
                        ($node instanceof Node\Expr\MethodCall || $node instanceof Node\Expr\StaticCall) &&
                        !isset($this->processedRouteNodes[spl_object_id($node)])
                    ) {
                        $this->inspectRouteChain($node);
                    }

                    // Masuk ke dalam Closure/ArrowFunction grup rute: push middleware ke stack
                    if ($node instanceof Node\Expr\Closure || $node instanceof Node\Expr\ArrowFunction) {
                        $cid = spl_object_id($node);
                        $parentScope = end($this->middlewareStack) ?: [];
                        $added = $this->pendingGroupMiddlewares[$cid] ?? [];
                        $removed = $this->pendingExcludedMiddlewares[$cid] ?? [];
                        $nextScope = array_values(array_diff(
                            array_unique(array_merge($parentScope, $added)),
                            $removed
                        ));
                        $this->middlewareStack[] = $nextScope;
                    }
                }

                if ($node instanceof Node\Stmt\Class_) {
                    $this->currentClass = $node->name ? $node->name->toString() : 'AnonymousClass';
                    $this->propertyTypes = [];
                }

                if ($node instanceof Node\Stmt\Property && $node->type instanceof Node\Name) {
                    $resolvedType = $this->resolveClassName($node->type->toString());
                    foreach ($node->props as $prop) {
                        $this->propertyTypes[$prop->name->toString()] = $resolvedType;
                    }
                }

                if ($node instanceof Node\Stmt\ClassMethod) {
                    $methodName = $node->name->toString();

                    if (strtolower($methodName) === '__construct') {
                        foreach ($node->params as $param) {
                            if (
                                $param->flags !== 0 &&
                                $param->type instanceof Node\Name &&
                                $param->var instanceof Node\Expr\Variable &&
                                is_string($param->var->name)
                            ) {
                                $this->propertyTypes[$param->var->name] = $this->resolveClassName($param->type->toString());
                            }
                        }
                    }

                    if (in_array(strtolower($methodName), $this->ignoredMethods, true)) {
                        $this->currentMethod = null;
                        return;
                    }

                    $fqcn = $this->currentNamespace
                        ? $this->currentNamespace . '\\' . ($this->currentClass ?? 'Global')
                        : ($this->currentClass ?? 'Global');

                    $calls = [];

                    // Deteksi FormRequest khusus pada parameter Controller
                    foreach ($node->params as $param) {
                        if ($param->type instanceof Node\Name) {
                            $shortType = $param->type->getLast();
                            if (
                                str_ends_with($shortType, 'Request') &&
                                strtolower($shortType) !== 'request'
                            ) {
                                $calls[] = [
                                    'type' => 'guard_call',
                                    'target' => $shortType . '::authorize',
                                    'line' => $param->getStartLine(),
                                ];
                            }
                        }
                    }

                    $this->currentMethod = [
                        'id' => $fqcn . '::' . $methodName,
                        'name' => $methodName,
                        'class' => $fqcn,
                        'file' => $this->filePath,
                        'start_line' => $node->getStartLine(),
                        'end_line' => $node->getEndLine(),
                        'calls' => $calls,
                    ];
                }

                if ($this->currentMethod !== null) {
                    if ($node instanceof Node\Expr\MethodCall && $node->name instanceof Node\Identifier) {
                        $targetMethod = $node->name->toString();

                        if (
                            $node->var instanceof Node\Expr\PropertyFetch &&
                            $node->var->var instanceof Node\Expr\Variable &&
                            $node->var->var->name === 'this' &&
                            $node->var->name instanceof Node\Identifier
                        ) {
                            $propName = $node->var->name->toString();
                            if (isset($this->propertyTypes[$propName])) {
                                $targetExpr = $this->propertyTypes[$propName] . '::' . $targetMethod;
                            } else {
                                $targetExpr = '$this->' . $propName . '->' . $targetMethod;
                            }
                        } elseif (
                            $node->var instanceof Node\Expr\Variable &&
                            $node->var->name === 'this'
                        ) {
                            $fqcn = $this->currentNamespace
                                ? $this->currentNamespace . '\\' . ($this->currentClass ?? 'Global')
                                : ($this->currentClass ?? 'Global');
                            $targetExpr = $fqcn . '::' . $targetMethod;
                        } else {
                            $caller = $node->var instanceof Node\Expr\Variable && is_string($node->var->name)
                                ? '$' . $node->var->name
                                : 'expr';
                            $targetExpr = $caller . '->' . $targetMethod;
                        }

                        $this->currentMethod['calls'][] = [
                            'type' => 'method_call',
                            'target' => $targetExpr,
                            'line' => $node->getStartLine(),
                        ];
                    }

                    if ($node instanceof Node\Expr\StaticCall && $node->name instanceof Node\Identifier) {
                        $rawClass = $node->class instanceof Node\Name ? $node->class->toString() : 'dynamic';
                        $resolvedClass = $node->class instanceof Node\Name
                            ? $this->resolveClassName($rawClass)
                            : $rawClass;

                        $this->currentMethod['calls'][] = [
                            'type' => 'static_call',
                            'target' => $resolvedClass . '::' . $node->name->toString(),
                            'line' => $node->getStartLine(),
                        ];
                    }
                }
            }

            public function leaveNode(Node $node)
            {
                if ($this->isRouteFile && ($node instanceof Node\Expr\Closure || $node instanceof Node\Expr\ArrowFunction)) {
                    if (count($this->middlewareStack) > 1) {
                        array_pop($this->middlewareStack);
                    }
                }

                if ($node instanceof Node\Stmt\ClassMethod && $this->currentMethod !== null) {
                    $this->extracted[] = $this->currentMethod;
                    $this->currentMethod = null;
                }

                if ($node instanceof Node\Stmt\Class_) {
                    $this->currentClass = null;
                    $this->propertyTypes = [];
                }
            }

            public function finalizeRoutes(): void
            {
                if (!$this->isRouteFile || empty($this->guardedRouteMappings)) {
                    return;
                }

                $this->extracted[] = [
                    'id' => 'Routes\\RouteGuardMap::dispatch',
                    'name' => 'dispatch',
                    'class' => 'Routes\\RouteGuardMap',
                    'file' => $this->filePath,
                    'start_line' => 1,
                    'end_line' => max(array_column($this->guardedRouteMappings, 'line')),
                    'calls' => $this->guardedRouteMappings,
                ];
            }
        };

        $traverser = new NodeTraverser();
        $traverser->addVisitor($visitor);
        $traverser->traverse($ast);
        $visitor->finalizeRoutes();

        array_push($symbols, ...$visitor->extracted);
    } catch (Error $e) {
        $symbols[] = [
            'file' => $filePath,
            'parse_error' => $e->getMessage(),
        ];
    }
}

$output = [
    'parser' => 'nikic/php-parser',
    'language' => 'php',
    'total_files' => count($phpFiles),
    'symbols' => $symbols,
];

echo json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . PHP_EOL;