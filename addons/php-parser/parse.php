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

// Kumpulkan semua file .php (abaikan folder vendor & storage)
$phpFiles = [];
if (is_file($targetPath)) {
    $phpFiles[] = $targetPath;
} else {
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($targetPath, FilesystemIterator::SKIP_DOTS)
    );
    foreach ($iterator as $file) {
        $path = $file->getPathname();
        if (
            $file->getExtension() === 'php' &&
            !str_contains($path, DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR) &&
            !str_contains($path, DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR)
        ) {
            $phpFiles[] = $path;
        }
    }
}

$parser = (new ParserFactory())->createForNewestSupportedVersion();
$symbols = [];

foreach ($phpFiles as $filePath) {
    $code = file_get_contents($filePath);
    if ($code === false) {
        continue;
    }

    try {
        $ast = $parser->parse($code);
        if ($ast === null) {
            continue;
        }

        $visitor = new class($filePath) extends NodeVisitorAbstract {
            public array $extracted = [];
            private string $filePath;
            private string $currentNamespace = '';
            private ?string $currentClass = null;
            private ?array $currentMethod = null;

            public function __construct(string $filePath)
            {
                $this->filePath = $filePath;
            }

            public function enterNode(Node $node)
            {
                if ($node instanceof Node\Stmt\Namespace_) {
                    $this->currentNamespace = $node->name ? $node->name->toString() : '';
                }

                if ($node instanceof Node\Stmt\Class_) {
                    $this->currentClass = $node->name ? $node->name->toString() : 'AnonymousClass';
                }

                if ($node instanceof Node\Stmt\ClassMethod) {
                    $fqcn = $this->currentNamespace
                        ? $this->currentNamespace . '\\' . ($this->currentClass ?? 'Global')
                        : ($this->currentClass ?? 'Global');

                    $this->currentMethod = [
                        'id' => $fqcn . '::' . $node->name->toString(),
                        'name' => $node->name->toString(),
                        'class' => $fqcn,
                        'file' => $this->filePath,
                        'start_line' => $node->getStartLine(),
                        'end_line' => $node->getEndLine(),
                        'calls' => [],
                    ];
                }

                // Tangkap pemanggilan method/fungsi di dalam method aktif (untuk Call Graph & Audit Tags)
                if ($this->currentMethod !== null) {
                    // Contoh: $order->save(), $this->paymentService->charge()
                    if ($node instanceof Node\Expr\MethodCall && $node->name instanceof Node\Identifier) {
                        $caller = $node->var instanceof Node\Expr\Variable && is_string($node->var->name)
                            ? '$' . $node->var->name
                            : 'expr';
                        $this->currentMethod['calls'][] = [
                            'type' => 'method_call',
                            'target' => $caller . '->' . $node->name->toString(),
                            'line' => $node->getStartLine(),
                        ];
                    }

                    // Contoh: Log::info(), DB::transaction(), Auth::check(), Order::create()
                    if ($node instanceof Node\Expr\StaticCall && $node->name instanceof Node\Identifier) {
                        $className = $node->class instanceof Node\Name ? $node->class->toString() : 'dynamic';
                        $this->currentMethod['calls'][] = [
                            'type' => 'static_call',
                            'target' => $className . '::' . $node->name->toString(),
                            'line' => $node->getStartLine(),
                        ];
                    }
                }
            }

            public function leaveNode(Node $node)
            {
                if ($node instanceof Node\Stmt\ClassMethod && $this->currentMethod !== null) {
                    $this->extracted[] = $this->currentMethod;
                    $this->currentMethod = null;
                }

                if ($node instanceof Node\Stmt\Class_) {
                    $this->currentClass = null;
                }
            }
        };

        $traverser = new NodeTraverser();
        $traverser->addVisitor($visitor);
        $traverser->traverse($ast);

        array_push($symbols, ...$visitor->extracted);
    } catch (Error $e) {
        // Catat file yang gagal di-parse tanpa menghentikan keseluruhan proses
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