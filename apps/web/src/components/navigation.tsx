'use client';

import { Button } from '@atlas/ui';
import { Menu, X, Bell, Moon, Sun, User, Home, BookOpen, Code, Database, Award, Settings, BarChart3, LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useState, useEffect, useContext } from 'react';

import { AuthContext } from '@/contexts/auth-context';

const navigationItems = [
  { name: 'Home', href: '/', icon: Home },
  { name: 'Explore', href: '/explore', icon: BookOpen },
  { name: 'Dashboard', href: '/dashboard', icon: BarChart3 },
  { name: 'Learn', href: '/learning', icon: Code },
  { name: 'Lab', href: '/workspace', icon: Database },
  { name: 'Projects', href: '/projects', icon: Award },
  { name: 'Assessments', href: '/assessments', icon: Award },
  { name: 'Portfolio', href: '/portfolio', icon: Award },
  { name: 'Settings', href: '/settings', icon: Settings },
];

// Inner component that uses auth context - only renders after hydration
function NavigationInner() {
  const [mounted, setMounted] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const auth = useContext(AuthContext);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  // During SSR or before AuthProvider mounts, auth context is undefined
  // Return minimal navigation without user-specific items
  if (!mounted || !auth) {
    return (
      <header className="border-b" role="banner">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2 font-bold text-xl">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <Code className="h-5 w-5 text-primary-foreground" />
              </div>
              <span>Atlas</span>
            </Link>
            <nav className="hidden md:flex items-center gap-1" role="navigation" aria-label="Main navigation">
              {navigationItems.slice(0, 2).map((item) => ( // Home, Explore only
                <Link key={item.name} href={item.href}>
                  <Button
                    variant={pathname === item.href ? 'default' : 'ghost'}
                    size="sm"
                  >
                    <item.icon className="h-4 w-4 mr-2" />
                    {item.name}
                  </Button>
                </Link>
              ))}
            </nav>
            <div className="hidden md:flex items-center gap-2">
              <Link href="/auth/signin">
                <Button variant="ghost" size="sm">
                  <User className="h-4 w-4 mr-2" />
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>
    );
  }

  const { user, signOut } = auth;

  const ToggleTheme = () => (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </Button>
  );

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <header className="border-b" role="banner">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Code className="h-5 w-5 text-primary-foreground" />
            </div>
            <span>Atlas</span>
          </Link>
          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" role="navigation" aria-label="Main navigation">
            {navigationItems.map((item) => (
              <Link key={item.name} href={item.href}>
                <Button
                  variant={pathname === item.href ? 'default' : 'ghost'}
                  size="sm"
                >
                  <item.icon className="h-4 w-4 mr-2" aria-hidden="true" />
                  {item.name}
                </Button>
              </Link>
            ))}
          </nav>
          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label="Toggle menu"
              aria-expanded={isMenuOpen}
              aria-controls="mobile-menu"
            >
              {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2">
            <ToggleTheme />
            <Button variant="ghost" size="icon" aria-label="Notifications">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </Button>
            {user ? (
              <>
                <Link href="/portfolio">
                  <Button variant="ghost" size="sm">
                    <User className="h-4 w-4 mr-2" aria-hidden="true" />
                    {user.user_metadata?.name || user.email?.split('@')[0]}
                  </Button>
                </Link>
                <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Logout">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </Button>
              </>
            ) : (
              <Link href="/auth/signin">
                <Button variant="ghost" size="sm">
                  <User className="h-4 w-4 mr-2" aria-hidden="true" />
                  Sign In
                </Button>
              </Link>
            )}
          </div>
        </div>
        {/* Mobile Menu */}
        {isMenuOpen && (
          <div id="mobile-menu" className="md:hidden py-4 border-t" role="navigation" aria-label="Mobile menu">
            <nav className="flex flex-col gap-2">
              {navigationItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setIsMenuOpen(false)}
                >
                  <Button
                    variant={pathname === item.href ? 'default' : 'ghost'}
                    className="w-full justify-start"
                  >
                    <item.icon className="h-4 w-4 mr-2" />
                    {item.name}
                  </Button>
                </Link>
              ))}
              {user ? (
                <>
                  <div className="border-t pt-2 mt-2">
                    <p className="text-xs text-muted-foreground px-2">Signed in as</p>
                    <p className="text-sm font-medium px-2">{user.email}</p>
                    <Button
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={handleLogout}
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Logout
                    </Button>
                  </div>
                </>
              ) : (
                <Link
                  href="/auth/signin"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <Button
                    variant="ghost"
                    className="w-full justify-start"
                  >
                    <User className="h-4 w-4 mr-2" />
                    Sign In
                  </Button>
                </Link>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}

export function Navigation() {
  return <NavigationInner />;
}