import SwiftUI
import WidgetKit

// The app writes the baby's state to the shared App Group (src/lib/widget.ts → key "baby")
// and asks WidgetKit to reload. This widget just reads and draws it.

private let appGroup = "group.app.podling"

struct BabyState: Codable {
    var name: String = "Bean"
    var level: Int = 1
    var stage: String = "egg"
    var mood: String = "happy"
    var health: Int = 80
    var xpPct: Int = 0
    var head: String = ""
    var body: String = ""
    var held: String = ""
    var pod: String = "Your pod"
    var weekPct: Int = 0
    var checkedIn: Int = 0
    var streak: Int = 0
    var updated: Double = 0

    static func load() -> BabyState {
        guard
            let raw = UserDefaults(suiteName: appGroup)?.string(forKey: "baby"),
            let data = raw.data(using: .utf8),
            let state = try? JSONDecoder().decode(BabyState.self, from: data)
        else { return BabyState() }
        return state
    }
}

struct Entry: TimelineEntry {
    let date: Date
    let baby: BabyState
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: .now, baby: BabyState(level: 4, stage: "sprout", xpPct: 60, pod: "Hot Girl Lifters", weekPct: 70, streak: 5)) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(Entry(date: .now, baby: BabyState.load())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        // The app pushes updates; this refresh is a fallback (and lets the baby get hungry by evening).
        let next = Calendar.current.date(byAdding: .hour, value: 2, to: .now) ?? .now.addingTimeInterval(7200)
        completion(Timeline(entries: [Entry(date: .now, baby: BabyState.load())], policy: .after(next)))
    }
}

/// A SwiftUI take on the app's Gym Baby: a blob with a face, a stage-colored body and its headwear.
struct BabyView: View {
    let baby: BabyState
    var hungry: Bool { baby.checkedIn == 0 && Calendar.current.component(.hour, from: .now) >= 17 }

    var bodyColors: [Color] {
        switch baby.stage {
        case "egg": return [Color(red: 1, green: 0.97, blue: 0.93), Color(red: 0.95, green: 0.87, blue: 0.78)]
        case "legend": return [Color(red: 1, green: 0.85, blue: 0.54), Color(red: 0.96, green: 0.65, blue: 0.14)]
        case "athlete": return [Color(red: 1, green: 0.7, blue: 0.79), Color(red: 0.94, green: 0.38, blue: 0.56)]
        default: return [Color("bodyLight"), Color("bodyDark")]
        }
    }

    var body: some View {
        GeometryReader { geo in
            let s = min(geo.size.width, geo.size.height)
            ZStack {
                Ellipse()
                    .fill(RadialGradient(colors: bodyColors, center: UnitPoint(x: 0.4, y: 0.35), startRadius: 0, endRadius: s * 0.6))
                    .frame(width: s * 0.86, height: s * (baby.stage == "egg" ? 0.92 : 0.8))
                    .offset(y: s * 0.05)
                face(s)
                if baby.head == "sweatband" {
                    Capsule().fill(Color("berry")).frame(width: s * 0.7, height: s * 0.08).offset(y: -s * 0.2)
                } else if baby.head == "crown" {
                    Image(systemName: "crown.fill").font(.system(size: s * 0.22)).foregroundStyle(Color(red: 0.96, green: 0.72, blue: 0.24)).offset(y: -s * 0.38)
                } else if baby.stage == "sprout" {
                    Image(systemName: "leaf.fill").font(.system(size: s * 0.16)).foregroundStyle(Color("sage")).offset(y: -s * 0.38)
                }
                if baby.mood == "shielded" {
                    Circle().strokeBorder(Color.blue.opacity(0.5), style: StrokeStyle(lineWidth: 2, dash: [4, 4])).frame(width: s, height: s)
                }
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    @ViewBuilder func face(_ s: CGFloat) -> some View {
        let eyeY = s * (baby.stage == "egg" ? 0.08 : 0.02)
        let sad = baby.mood == "sad" || hungry
        HStack(spacing: s * 0.18) {
            ForEach(0..<2, id: \.self) { _ in
                if sad {
                    Capsule().fill(Color("plum")).frame(width: s * 0.1, height: s * 0.025)
                } else {
                    Circle().fill(Color("plum")).frame(width: s * 0.09, height: s * 0.09)
                        .overlay(Circle().fill(.white).frame(width: s * 0.03).offset(x: s * 0.015, y: -s * 0.015))
                }
            }
        }
        .offset(y: eyeY)
        Smile(frown: sad)
            .stroke(Color("plum"), style: StrokeStyle(lineWidth: max(2, s * 0.025), lineCap: .round))
            .frame(width: s * 0.14, height: s * 0.06)
            .offset(y: eyeY + s * 0.12)
    }
}

struct Smile: Shape {
    var frown: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.minX, y: frown ? r.maxY : r.minY))
        p.addQuadCurve(to: CGPoint(x: r.maxX, y: frown ? r.maxY : r.minY), control: CGPoint(x: r.midX, y: frown ? r.minY : r.maxY * 1.6))
        return p
    }
}

struct PodlingWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: Entry
    var b: BabyState { entry.baby }

    var status: String {
        if b.mood == "shielded" { return "Shielded 🛡️" }
        if b.checkedIn == 0 { return "Feed me a vlog!" }
        return "\(b.weekPct)% of week"
    }

    var body: some View {
        switch family {
        case .systemMedium:
            HStack(spacing: 14) {
                BabyView(baby: b).frame(width: 110, height: 110)
                VStack(alignment: .leading, spacing: 6) {
                    Text(b.pod).font(.caption).fontWeight(.bold).foregroundStyle(Color("berry")).lineLimit(1)
                    Text("\(b.name) · Lv \(b.level)").font(.system(.title3, design: .serif)).fontWeight(.semibold).foregroundStyle(Color("plum"))
                    ProgressView(value: Double(b.weekPct), total: 100).tint(Color("berry"))
                    HStack {
                        Text("🔥 \(b.streak)").font(.caption).fontWeight(.bold)
                        Spacer()
                        Text(status).font(.caption).fontWeight(.semibold)
                    }
                    .foregroundStyle(Color("plum"))
                }
            }
        default:
            VStack(spacing: 2) {
                HStack {
                    Text("Lv \(b.level)").font(.caption2).fontWeight(.heavy).foregroundStyle(Color("berry"))
                    Spacer()
                    Text("🔥\(b.streak)").font(.caption2).fontWeight(.heavy).foregroundStyle(Color("plum"))
                }
                BabyView(baby: b)
                Text(status).font(.caption).fontWeight(.bold).foregroundStyle(Color("plum")).lineLimit(1)
            }
        }
    }
}

@main
struct PodlingWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PodlingWidget", provider: Provider()) { entry in
            PodlingWidgetView(entry: entry)
                .containerBackground(Color(red: 1, green: 0.83, blue: 0.89), for: .widget)
                .widgetURL(URL(string: entry.baby.checkedIn == 0 ? "podling://record" : "podling://"))
        }
        .configurationDisplayName("Gym Baby")
        .description("Your pod’s baby, this week’s goal and your streak.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
