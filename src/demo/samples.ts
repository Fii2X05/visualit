import type { BaseNode, GraphNode } from "../lib/types";

/*
 * Demo source code for running outside Tauri. Each block is the body of one
 * node, placed at `start` in its file. In the real app these lines come from
 * the project on disk via the `read_source_range` command.
 *
 * Calls and gap alerts are located by a text match, so their line numbers
 * always point at the code that actually contains them.
 */

interface DemoBlock {
  file: string;
  start: number;
  lines: string[];
  calls?: { match: string; target: string | null; label?: string }[];
  gap?: { match: string; message: string };
}

export const DEMO_BLOCKS: Record<string, DemoBlock> = {
  "login-form": {
    file: "app/Livewire/LoginForm.php",
    start: 31,
    lines: [
      "public function submit()",
      "{",
      "    $this->validate();",
      "    $this->http->post('/api/login', $this->only('email', 'password'));",
      "}",
    ],
    calls: [{ match: "$this->http->post", target: "auth-controller" }],
  },
  "profile-view": {
    file: "resources/views/profile/edit.blade.php",
    start: 12,
    lines: [
      "<form method=\"POST\" action=\"{{ route('profile.update') }}\">",
      "    @csrf",
      "    <input name=\"name\" value=\"{{ $user->name }}\">",
      "    <button type=\"submit\">Simpan</button>",
      "</form>",
    ],
    calls: [{ match: "route('profile.update')", target: "user-controller" }],
  },
  dashboard: {
    file: "resources/views/dashboard.blade.php",
    start: 4,
    lines: [
      "@php $reports = app(ReportController::class)->export(); @endphp",
      "@foreach ($reports as $report)",
      "    <x-report-card :report=\"$report\" />",
      "@endforeach",
    ],
    calls: [{ match: "ReportController::class", target: "report-controller" }],
  },
  "checkout-view": {
    file: "app/Livewire/Checkout.php",
    start: 58,
    lines: [
      "public function place()",
      "{",
      "    app(OrderController::class)->store(request()->merge(['items' => $this->cart]));",
      "}",
    ],
    calls: [{ match: "OrderController::class", target: "order-controller" }],
  },
  "auth-controller": {
    file: "app/Http/Controllers/AuthController.php",
    start: 42,
    lines: [
      "public function login(Request $request)",
      "{",
      "    $credentials = $request->validate(['email' => 'required|email', 'password' => 'required']);",
      "    $result = $this->auth->attempt($credentials);",
      "    $this->audit->write('login', $credentials['email']);",
      "    return response()->json($result);",
      "}",
    ],
    calls: [
      { match: "$this->auth->attempt", target: "auth-service" },
      { match: "$this->audit->write", target: "audit-log" },
    ],
    gap: {
      match: "$this->auth->attempt",
      message: "Percobaan login tidak dibatasi (throttle). Akun bisa ditebak lewat percobaan berulang.",
    },
  },
  "user-controller": {
    file: "app/Http/Controllers/UserController.php",
    start: 84,
    lines: [
      "public function update(Request $request)",
      "{",
      "    $user = $request->user();",
      "    $this->users->updateProfile($user->id, $request->all());",
      "    return response()->json($user);",
      "}",
    ],
    calls: [{ match: "$this->users->updateProfile", target: "user-service-update" }],
    gap: {
      match: "$this->users->updateProfile",
      message: "Input mentah `$request->all()` diteruskan ke mutasi data tanpa validasi field. Pengguna bisa menyisipkan is_admin.",
    },
  },
  "order-controller": {
    file: "app/Http/Controllers/OrderController.php",
    start: 27,
    lines: [
      "public function store(Request $request)",
      "{",
      "    $data = $request->validated();",
      "    $order = $this->orders->place($data);",
      "    return response()->json($order, 201);",
      "}",
    ],
    calls: [{ match: "$this->orders->place", target: "order-service" }],
  },
  "report-controller": {
    file: "app/Http/Controllers/ReportController.php",
    start: 19,
    lines: [
      "public function export()",
      "{",
      "    $rows = $this->users->listAll();",
      "    return response()->streamDownload(fn () => print_csv($rows), 'users.csv');",
      "}",
    ],
    calls: [{ match: "$this->users->listAll", target: "user-service-list" }],
  },
  "auth-service": {
    file: "app/Services/AuthService.php",
    start: 22,
    lines: [
      "public function attempt(array $credentials)",
      "{",
      "    $user = User::where('email', $credentials['email'])->first();",
      "    if (! $user || ! Hash::check($credentials['password'], $user->password)) {",
      "        return null;",
      "    }",
      "    $token = $this->sessions->put($user->id);",
      "    return ['token' => $token];",
      "}",
    ],
    calls: [
      { match: "User::where", target: "user-model" },
      { match: "$this->sessions->put", target: "session-store" },
    ],
  },
  "session-store": {
    file: "app/Support/SessionStore.php",
    start: 18,
    lines: [
      "public function put(int $userId): string",
      "{",
      "    $token = Str::random(40);",
      "    Redis::setex(\"session:$token\", 900, $userId);",
      "    return $token;",
      "}",
    ],
  },
  "user-service-update": {
    file: "app/Services/UserService.php",
    start: 37,
    lines: [
      "public function updateProfile(int $id, array $data)",
      "{",
      "    $user = User::findOrFail($id);",
      "    $user->fill($data);",
      "    $user->save();",
      "    return $user;",
      "}",
    ],
    calls: [
      { match: "User::findOrFail", target: "user-model" },
      { match: "$user->save()", target: "user-model" },
    ],
  },
  "user-service-list": {
    file: "app/Services/UserService.php",
    start: 52,
    lines: [
      "public function listAll()",
      "{",
      "    return User::all();",
      "}",
    ],
    calls: [{ match: "User::all", target: "user-model" }],
    gap: {
      match: "User::all",
      message: "Seluruh tabel pengguna diambil tanpa paginasi. Respons akan melambat seiring bertambahnya data.",
    },
  },
  "order-service": {
    file: "app/Services/OrderService.php",
    start: 41,
    lines: [
      "public function place(array $data): Order",
      "{",
      "    $order = new Order(['user_id' => $data['user_id'], 'status' => 'new']);",
      "    $order->save();",
      "    foreach ($data['items'] as $item) {",
      "        $order->items()->create($item);",
      "    }",
      "    $this->mailer->send($order->user, 'order-placed');",
      "    return $order;",
      "}",
    ],
    calls: [
      { match: "$order->save()", target: "order-model" },
      { match: "items()->create", target: null, label: "OrderItem (di luar graph)" },
      { match: "$this->mailer->send", target: "mail-service" },
    ],
    gap: {
      match: "$order->save()",
      message: "Mutasi data `$order->save()` tidak memiliki pencatatan Audit Log dan tidak dibungkus DB::transaction().",
    },
  },
  "mail-service": {
    file: "app/Services/MailService.php",
    start: 15,
    lines: [
      "public function send(User $user, string $template): void",
      "{",
      "    Mail::to($user)->queue(new Notification($template));",
      "}",
    ],
  },
  "user-model": {
    file: "app/Models/User.php",
    start: 12,
    lines: [
      "class User extends Authenticatable",
      "{",
      "    protected $fillable = ['name', 'email', 'password'];",
      "    protected $casts = ['email_verified_at' => 'datetime'];",
      "}",
    ],
    gap: {
      match: "protected $fillable",
      message: "Atribut `password` tidak disembunyikan dengan $hidden, sehingga ikut muncul di respons JSON.",
    },
  },
  "order-model": {
    file: "app/Models/Order.php",
    start: 33,
    lines: [
      "class Order extends Model",
      "{",
      "    protected $fillable = ['user_id', 'status', 'total'];",
      "    public function items()",
      "    {",
      "        return $this->hasMany(OrderItem::class);",
      "    }",
      "}",
    ],
  },
  "audit-log": {
    file: "app/Models/AuditLog.php",
    start: 9,
    lines: [
      "public function write(string $action, string $actor): void",
      "{",
      "    $this->create(['action' => $action, 'actor' => $actor, 'at' => now()]);",
      "}",
    ],
  },
};

/** Resolves call sites and gap lines against the block text. Throws if a match is missing. */
export function withDemo(nodes: BaseNode[]): GraphNode[] {
  return nodes.map((node) => {
    const block = DEMO_BLOCKS[node.id];
    if (!block) return { ...node, endLine: node.line, calls: [] };

    const lineOf = (match: string) => {
      const index = block.lines.findIndex((text) => text.includes(match));
      if (index < 0) throw new Error(`[demo] "${match}" tidak ada di blok ${node.id}`);
      return block.start + index;
    };
    const textAt = (line: number) => block.lines[line - block.start].trim();

    return {
      ...node,
      file: block.file,
      line: block.start,
      endLine: block.start + block.lines.length - 1,
      calls: (block.calls ?? []).map((call) => {
        const line = lineOf(call.match);
        return { line, expression: textAt(line), targetId: call.target, targetLabel: call.label };
      }),
      gapAlert: block.gap ? { line: lineOf(block.gap.match), message: block.gap.message } : undefined,
    };
  });
}

/** Demo stand-in for the Rust `read_source_range` command. */
export function demoReadRange(file: string, start: number, end: number): string[] {
  const lines = new Map<number, string>();
  for (const block of Object.values(DEMO_BLOCKS)) {
    if (block.file !== file) continue;
    block.lines.forEach((text, i) => lines.set(block.start + i, text));
  }
  if (lines.size === 0) throw new Error(`Berkas tidak ditemukan: ${file}`);
  const out: string[] = [];
  for (let n = start; n <= end; n++) out.push(lines.get(n) ?? "");
  return out;
}
