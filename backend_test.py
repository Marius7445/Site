#!/usr/bin/env python3
"""
FiveSurface Backend API Testing Suite
Tests all major API endpoints and functionality
"""

import requests
import sys
import json
import io
from datetime import datetime
from pathlib import Path

class FiveSurfaceAPITester:
    def __init__(self, base_url="https://pbr-studio.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.admin_token = None
        self.user_token = None
        self.test_user_id = None
        self.test_texture_id = None
        self.test_folder_id = None
        self.test_post_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log(self, message, level="INFO"):
        """Log test messages"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None, headers=None, cookies=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if headers:
            test_headers.update(headers)
        
        if files:
            # Remove Content-Type for file uploads
            test_headers.pop('Content-Type', None)

        self.tests_run += 1
        self.log(f"Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers, cookies=cookies)
            elif method == 'POST':
                if files:
                    response = self.session.post(url, files=files, data=data, headers=test_headers, cookies=cookies)
                else:
                    response = self.session.post(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'PUT':
                response = self.session.put(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=test_headers, cookies=cookies)
            else:
                raise ValueError(f"Unsupported method: {method}")

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ PASSED - {name} - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                self.log(f"❌ FAILED - {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    self.log(f"   Error: {error_detail}")
                except:
                    self.log(f"   Error: {response.text}")
                self.failed_tests.append({
                    "test": name,
                    "expected": expected_status,
                    "actual": response.status_code,
                    "endpoint": endpoint
                })
                return False, {}

        except Exception as e:
            self.log(f"❌ FAILED - {name} - Exception: {str(e)}")
            self.failed_tests.append({
                "test": name,
                "error": str(e),
                "endpoint": endpoint
            })
            return False, {}

    def test_stats_and_visit(self):
        """Test stats endpoints"""
        # Record visit
        self.run_test("Record Visit", "POST", "stats/visit", 200)
        
        # Get stats
        success, stats = self.run_test("Get Stats", "GET", "stats", 200)
        if success:
            required_fields = ['users', 'textures_uploaded', 'visits']
            for field in required_fields:
                if field not in stats:
                    self.log(f"❌ Missing field in stats: {field}")
                    return False
        return success

    def test_admin_login(self):
        """Test admin login"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "adminbyyurofrfr@thyro.eu", "password": "moijesuisbeaumaistyroaussi1432567..//yuieo"}
        )
        
        if success and 'id' in response:
            # Check for access_token in response (localStorage fallback)
            if 'access_token' in response:
                self.admin_token = response['access_token']
                self.log("✅ Admin login successful with access_token in response")
                return True
            # Check if cookies are set
            elif 'access_token' in self.session.cookies:
                self.admin_token = self.session.cookies['access_token']
                self.log("✅ Admin login successful with cookies")
                return True
            else:
                self.log("❌ Admin login missing both token and cookies")
                return False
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
            # Check for access_token in response (localStorage fallback)
            if 'access_token' in response:
                self.user_token = response['access_token']
                self.log("✅ User registration successful with access_token in response")
                return True
            elif 'access_token' in self.session.cookies:
                self.user_token = self.session.cookies['access_token']
                self.log("✅ User registration successful with cookies")
                return True
        return False

    def test_auth_me(self):
        """Test getting current user info"""
        return self.run_test("Get Current User", "GET", "auth/me", 200)[0]

    def test_auth_me_with_bearer_token(self):
        """Test /api/auth/me with Bearer token authentication"""
        if not self.admin_token:
            self.log("❌ No admin token available for Bearer test")
            return False
        
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        success, response = self.run_test(
            "Get Current User with Bearer Token", 
            "GET", 
            "auth/me", 
            200, 
            headers=headers
        )
        
        if success and 'id' in response and response.get('role') == 'admin':
            self.log("✅ Bearer token authentication working for admin user")
            return True
        return False

    def test_logout(self):
        """Test logout"""
        return self.run_test("Logout", "POST", "auth/logout", 200)[0]

    def test_discord_oauth_url(self):
        """Test Discord OAuth URL generation"""
        success, response = self.run_test("Discord OAuth URL", "GET", "auth/discord", 200)
        if success and 'url' in response:
            if 'discord.com/api/oauth2/authorize' in response['url']:
                self.log("✅ Discord OAuth URL contains correct redirect")
                return True
            else:
                self.log("❌ Discord OAuth URL malformed")
        return False

    def test_folder_operations(self):
        """Test folder creation and management"""
        # Create folder
        success, response = self.run_test(
            "Create Folder",
            "POST",
            "folders",
            200,
            data={"name": "Test Folder"}
        )
        
        if success and 'id' in response:
            self.test_folder_id = response['id']
            
            # Get folders
            success, folders = self.run_test("Get Folders", "GET", "folders", 200)
            if success and isinstance(folders, list):
                folder_found = any(f['id'] == self.test_folder_id for f in folders)
                if folder_found:
                    self.log("✅ Folder created and retrieved successfully")
                    return True
        return False

    def test_texture_upload(self):
        """Test texture upload"""
        # Create a simple test image (1x1 PNG)
        png_data = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\tpHYs\x00\x00\x0b\x13\x00\x00\x0b\x13\x01\x00\x9a\x9c\x18\x00\x00\x00\x0cIDATx\x9cc```\x00\x00\x00\x04\x00\x01\xdd\x8d\xb4\x1c\x00\x00\x00\x00IEND\xaeB`\x82'
        
        files = {
            'file': ('test_texture.png', io.BytesIO(png_data), 'image/png')
        }
        data = {'name': 'Test Texture'}
        
        success, response = self.run_test(
            "Upload Texture",
            "POST",
            "textures/upload",
            200,
            data=data,
            files=files
        )
        
        if success and 'id' in response:
            self.test_texture_id = response['id']
            self.log(f"✅ Texture uploaded with ID: {self.test_texture_id}")
            return True
        return False

    def test_texture_operations(self):
        """Test texture-related operations"""
        if not self.test_texture_id:
            self.log("❌ No texture ID available for testing")
            return False
        
        # Get texture
        success = self.run_test(
            "Get Texture",
            "GET",
            f"textures/{self.test_texture_id}",
            200
        )[0]
        
        if not success:
            return False
        
        # Get texture file
        success = self.run_test(
            "Get Texture File",
            "GET",
            f"textures/{self.test_texture_id}/file",
            200
        )[0]
        
        if not success:
            return False
        
        # Resize texture
        success = self.run_test(
            "Resize Texture",
            "POST",
            f"textures/{self.test_texture_id}/resize?width=512&height=512",
            200
        )[0]
        
        if not success:
            return False
        
        # Generate PBR maps
        success = self.run_test(
            "Generate PBR Maps",
            "POST",
            f"textures/{self.test_texture_id}/generate-pbr",
            200
        )[0]
        
        if not success:
            return False
        
        # Like texture
        success = self.run_test(
            "Like Texture",
            "POST",
            f"textures/{self.test_texture_id}/like",
            200
        )[0]
        
        return success

    def test_my_textures(self):
        """Test getting user's textures"""
        return self.run_test("Get My Textures", "GET", "my/textures", 200)[0]

    def test_explore_textures(self):
        """Test explore/public textures"""
        success, response = self.run_test("Explore Textures", "GET", "explore", 200)
        if success and 'textures' in response and 'total' in response:
            self.log("✅ Explore endpoint returns proper structure")
            return True
        return False

    def test_forum_operations(self):
        """Test forum functionality"""
        # Get categories
        success, categories = self.run_test("Get Forum Categories", "GET", "forum/categories", 200)
        if not success or not isinstance(categories, list):
            return False
        
        # Create post
        success, response = self.run_test(
            "Create Forum Post",
            "POST",
            "forum/posts",
            200,
            data={
                "title": "Test Post",
                "content": "This is a test post",
                "category": "general"
            }
        )
        
        if success and 'id' in response:
            self.test_post_id = response['id']
            
            # Get posts
            success = self.run_test("Get Forum Posts", "GET", "forum/posts", 200)[0]
            if not success:
                return False
            
            # Get specific post
            success = self.run_test(
                "Get Forum Post",
                "GET",
                f"forum/posts/{self.test_post_id}",
                200
            )[0]
            
            if not success:
                return False
            
            # Create reply
            success = self.run_test(
                "Create Forum Reply",
                "POST",
                f"forum/posts/{self.test_post_id}/replies",
                200,
                data={"content": "Test reply"}
            )[0]
            
            return success
        
        return False

    def test_notifications(self):
        """Test notifications"""
        return self.run_test("Get Notifications", "GET", "notifications", 200)[0]

    def test_ranking(self):
        """Test ranking endpoints"""
        success1 = self.run_test("Get User Ranking", "GET", "ranking/users", 200)[0]
        success2 = self.run_test("Get Texture Ranking", "GET", "ranking/textures", 200)[0]
        return success1 and success2

    def test_admin_operations(self):
        """Test admin-only operations"""
        if not self.admin_token:
            self.log("❌ No admin token available")
            return False
        
        # Re-login as admin to ensure we have admin privileges
        self.test_admin_login()
        
        # Get users (admin only)
        success = self.run_test("Admin Get Users", "GET", "admin/users", 200)[0]
        
        return success

    def cleanup(self):
        """Clean up test data"""
        if self.test_texture_id:
            self.run_test(
                "Delete Test Texture",
                "DELETE",
                f"textures/{self.test_texture_id}",
                200
            )
        
        if self.test_folder_id:
            self.run_test(
                "Delete Test Folder",
                "DELETE",
                f"folders/{self.test_folder_id}",
                200
            )

    def run_all_tests(self):
        """Run all tests in sequence"""
        self.log("🚀 Starting FiveSurface API Tests")
        self.log(f"Base URL: {self.base_url}")
        
        # Basic tests (no auth required)
        self.log("\n📊 Testing Basic Endpoints...")
        self.test_stats_and_visit()
        self.test_discord_oauth_url()
        self.test_explore_textures()
        
        # Auth tests
        self.log("\n🔐 Testing Authentication...")
        if not self.test_admin_login():
            self.log("❌ Admin login failed - stopping tests")
            return False
        
        self.test_auth_me()
        self.test_auth_me_with_bearer_token()
        self.test_logout()
        
        # User registration and operations
        self.log("\n👤 Testing User Operations...")
        if not self.test_user_registration():
            self.log("❌ User registration failed - stopping user tests")
        else:
            self.test_auth_me()
            
            # Folder operations
            self.log("\n📁 Testing Folder Operations...")
            self.test_folder_operations()
            
            # Texture operations
            self.log("\n🖼️ Testing Texture Operations...")
            if self.test_texture_upload():
                self.test_texture_operations()
                self.test_my_textures()
            
            # Forum operations
            self.log("\n💬 Testing Forum Operations...")
            self.test_forum_operations()
            
            # Other user operations
            self.log("\n🔔 Testing Other User Operations...")
            self.test_notifications()
            self.test_ranking()
        
        # Admin operations
        self.log("\n👑 Testing Admin Operations...")
        self.test_admin_operations()
        
        # Cleanup
        self.log("\n🧹 Cleaning up...")
        self.cleanup()
        
        return True

    def print_summary(self):
        """Print test summary"""
        self.log("\n" + "="*50)
        self.log("📋 TEST SUMMARY")
        self.log("="*50)
        self.log(f"Total Tests: {self.tests_run}")
        self.log(f"Passed: {self.tests_passed}")
        self.log(f"Failed: {len(self.failed_tests)}")
        self.log(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        if self.failed_tests:
            self.log("\n❌ FAILED TESTS:")
            for test in self.failed_tests:
                expected = test.get("expected", "unknown")
                actual = test.get("actual", "unknown")
                error_msg = test.get('error', f'Expected {expected}, got {actual}')
                self.log(f"  - {test['test']}: {error_msg}")
        
        return len(self.failed_tests) == 0

def main():
    """Main test runner"""
    tester = FiveSurfaceAPITester()
    
    try:
        tester.run_all_tests()
        success = tester.print_summary()
        return 0 if success else 1
    except KeyboardInterrupt:
        tester.log("\n⚠️ Tests interrupted by user")
        return 1
    except Exception as e:
        tester.log(f"\n💥 Unexpected error: {str(e)}")
        return 1

if __name__ == "__main__":
    sys.exit(main())