import requests
import sys
import os
from datetime import datetime

class FiveSurfaceAPITester:
    def __init__(self):
        # Use the public endpoint from frontend .env
        self.base_url = "https://losantos-explorer.preview.emergentagent.com"
        self.session = requests.Session()  # Use session to handle cookies
        self.tests_run = 0
        self.tests_passed = 0
        self.admin_email = "adminbyyurofrfr@thyro.eu"
        self.admin_password = "moijesuisbeaumaistyroaussi1432567..//yuieo"
        self.test_user_id = None
        self.test_post_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=test_headers)
            elif method == 'PUT':
                response = self.session.put(url, json=data, headers=test_headers)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test basic health endpoint"""
        return self.run_test("Health Check", "GET", "", 200)

    def test_admin_login(self):
        """Test admin login"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": self.admin_email, "password": self.admin_password}
        )
        if success and 'id' in response:
            self.admin_user_id = response['id']
            print(f"   Admin ID: {self.admin_user_id}")
            return True
        return False

    def test_user_registration(self):
        """Test user registration"""
        test_email = f"test_user_{datetime.now().strftime('%H%M%S')}@test.com"
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={
                "email": test_email,
                "password": "TestPass123!",
                "name": "Test User"
            }
        )
        if success and 'id' in response:
            self.test_user_id = response['id']
            print(f"   Test User ID: {self.test_user_id}")
            return True
        return False

    def test_get_current_user(self):
        """Test getting current user info"""
        return self.run_test("Get Current User", "GET", "auth/me", 200)

    def test_get_posts(self):
        """Test getting forum posts"""
        return self.run_test("Get Posts", "GET", "posts", 200)

    def test_create_post(self):
        """Test creating a forum post"""
        success, response = self.run_test(
            "Create Post",
            "POST",
            "posts",
            200,
            data={
                "content": "Test post from API testing",
                "category": "general"
            }
        )
        if success and 'id' in response:
            self.test_post_id = response['id']
            print(f"   Test Post ID: {self.test_post_id}")
            return True
        return False

    def test_like_post(self):
        """Test liking a post"""
        if not self.test_post_id:
            print("❌ No test post ID available")
            return False
        return self.run_test(
            "Like Post",
            "POST",
            f"posts/{self.test_post_id}/like",
            200
        )

    def test_get_mappings(self):
        """Test getting map mappings"""
        return self.run_test("Get Mappings", "GET", "mappings", 200)

    def test_get_badges(self):
        """Test getting badges configuration"""
        return self.run_test("Get Badges", "GET", "badges", 200)

    def test_admin_stats(self):
        """Test admin stats endpoint"""
        return self.run_test("Admin Stats", "GET", "admin/stats", 200)

    def test_admin_users(self):
        """Test admin users endpoint"""
        return self.run_test("Admin Users", "GET", "admin/users", 200)

    def test_admin_posts(self):
        """Test admin posts endpoint"""
        return self.run_test("Admin Posts", "GET", "admin/posts", 200)

    def test_oauth_endpoints(self):
        """Test OAuth endpoint availability"""
        # Test GitHub OAuth URL (should return 501 if not configured)
        success, response = self.run_test(
            "GitHub OAuth URL",
            "GET",
            "auth/github/url",
            501  # Expected since GitHub OAuth is not configured
        )
        
        # Test Discord OAuth URL (should return 501 if not configured)
        success2, response2 = self.run_test(
            "Discord OAuth URL",
            "GET",
            "auth/discord/url",
            501  # Expected since Discord OAuth is not configured
        )
        
        return success and success2

def main():
    print("🚀 Starting FiveSurface API Testing...")
    print("=" * 50)
    
    tester = FiveSurfaceAPITester()
    
    # Basic health check
    if not tester.test_health_check()[0]:
        print("❌ Health check failed, stopping tests")
        return 1

    # Test admin login
    if not tester.test_admin_login():
        print("❌ Admin login failed, stopping tests")
        return 1

    # Test admin endpoints while logged in as admin
    tester.test_admin_stats()
    tester.test_admin_users()
    tester.test_admin_posts()

    # Test user registration (this will change the session)
    if not tester.test_user_registration():
        print("❌ User registration failed")

    # Test getting current user
    tester.test_get_current_user()

    # Test forum functionality
    tester.test_get_posts()
    if tester.test_create_post():
        tester.test_like_post()

    # Test mappings
    tester.test_get_mappings()

    # Test badges
    tester.test_get_badges()

    # Test OAuth endpoints
    tester.test_oauth_endpoints()

    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run) * 100 if tester.tests_run > 0 else 0
    print(f"📈 Success rate: {success_rate:.1f}%")
    
    if success_rate >= 80:
        print("✅ Backend API tests mostly successful")
        return 0
    else:
        print("❌ Backend API tests have significant failures")
        return 1

if __name__ == "__main__":
    sys.exit(main())