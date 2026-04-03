import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/api_service.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});
  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  Map<String, dynamic>? _stats;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _fetchStats();
  }

  Future<void> _fetchStats() async {
    try {
      final data = await ApiService.get('/admin/dashboard');
      if (mounted) setState(() { _stats = data; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      body: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Dashboard', style: GoogleFonts.inter(fontSize: 28, fontWeight: FontWeight.w700, color: Colors.white)),
                  Text('ShiftSure platform overview', style: GoogleFonts.inter(color: const Color(0xFF94A3B8))),
                ]),
                IconButton(icon: const Icon(Icons.refresh, color: Color(0xFF64748B)), onPressed: () { setState(() => _loading = true); _fetchStats(); }),
              ],
            ),
            const SizedBox(height: 32),
            if (_loading)
              const Center(child: CircularProgressIndicator())
            else
              Wrap(
                spacing: 20, runSpacing: 20,
                children: [
                  _StatCard(label: 'Active Pools', value: '${_stats?['active_pools'] ?? '--'}', icon: Icons.pool_rounded, color: const Color(0xFF6366F1)),
                  _StatCard(label: 'Riders Insured', value: '${_stats?['total_riders_insured'] ?? '--'}', icon: Icons.directions_bike_rounded, color: const Color(0xFF10B981)),
                  _StatCard(label: 'Total Payouts', value: '₹${_stats?['total_payouts_issued'] ?? '--'}', icon: Icons.payments_rounded, color: const Color(0xFFF59E0B)),
                  _StatCard(label: 'City Reserve', value: '₹${_stats?['city_reserve_level'] ?? '--'}', icon: Icons.account_balance_rounded, color: const Color(0xFF3B82F6)),
                ],
              ),
            const SizedBox(height: 40),
            Text('Platform Status', style: GoogleFonts.inter(fontSize: 18, fontWeight: FontWeight.w600, color: Colors.white)),
            const SizedBox(height: 16),
            _StatusRow(label: 'Backend API', online: true),
            _StatusRow(label: 'AI / Fraud Service', online: true),
            _StatusRow(label: 'Firestore', online: true),
          ],
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label, value;
  final IconData icon;
  final Color color;
  const _StatCard({required this.label, required this.value, required this.icon, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 220,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: const Color(0xFF1E293B),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 44, height: 44,
          decoration: BoxDecoration(color: color.withValues(alpha: 0.15), borderRadius: BorderRadius.circular(12)),
          child: Icon(icon, color: color, size: 22),
        ),
        const SizedBox(height: 16),
        Text(value, style: GoogleFonts.inter(fontSize: 32, fontWeight: FontWeight.w700, color: Colors.white)),
        const SizedBox(height: 4),
        Text(label, style: GoogleFonts.inter(color: const Color(0xFF94A3B8), fontSize: 14)),
      ]),
    );
  }
}

class _StatusRow extends StatelessWidget {
  final String label;
  final bool online;
  const _StatusRow({required this.label, required this.online});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(children: [
        Container(width: 8, height: 8, decoration: BoxDecoration(color: online ? const Color(0xFF10B981) : const Color(0xFFEF4444), shape: BoxShape.circle)),
        const SizedBox(width: 12),
        Text(label, style: GoogleFonts.inter(color: Colors.white)),
        const Spacer(),
        Text(online ? 'Online' : 'Offline', style: GoogleFonts.inter(color: online ? const Color(0xFF10B981) : const Color(0xFFEF4444), fontSize: 13)),
      ]),
    );
  }
}
