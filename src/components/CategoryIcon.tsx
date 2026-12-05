import {
  BatteryCharging,
  Box,
  Cable,
  Camera,
  CircuitBoard,
  Coins,
  Cpu,
  Laptop,
  Network,
  Package,
  Printer,
  Radio,
  Router,
  Smartphone,
  Wifi,
} from 'lucide-react';

export function CategoryIcon({ name, className = 'w-5 h-5' }: { name?: string; className?: string }) {
  switch (name) {
    case 'Wifi':
      return <Wifi className={className} />;
    case 'Router':
      return <Router className={className} />;
    case 'Network':
      return <Network className={className} />;
    case 'Radio':
      return <Radio className={className} />;
    case 'Cable':
      return <Cable className={className} />;
    case 'Cpu':
      return <Cpu className={className} />;
    case 'Box':
      return <Box className={className} />;
    case 'Coins':
      return <Coins className={className} />;
    case 'Printer':
      return <Printer className={className} />;
    case 'CircuitBoard':
      return <CircuitBoard className={className} />;
    case 'BatteryCharging':
      return <BatteryCharging className={className} />;
    case 'Camera':
      return <Camera className={className} />;
    case 'Laptop':
      return <Laptop className={className} />;
    case 'Smartphone':
      return <Smartphone className={className} />;
    default:
      return <Package className={className} />;
  }
}
