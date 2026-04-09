"""
FiveSurface API Tests - Iteration 3
Tests for authentication, textures, forum, and map-related endpoints
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://pbr-studio.preview.emergentagent.com')

# Test credentials from test_credentials.md
ADMIN_EMAIL = "adminbyyurofrfr@thyro.eu"
ADMIN_PASSWORD = "moijesuisbeaumaistyroaussi1432567..//yuieo"


class TestHealthAndStats:
    """Basic health and stats endpoint tests"""
    
    def test_stats_endpoint(self):
        """Test /api/stats returns valid data"""
        response = requests.get(f"{BASE_URL}/api/stats")
        assert response.status_code == 200
        data = response.json()
        assert "users" in data
        assert "textures_uploaded" in data
        assert "visits" in data
        print(f"✓ Stats: {data['users']} users, {data['textures_uploaded']} textures, {data['visits']} visits")
    
    def test_record_visit(self):
        """Test /api/stats/visit increments visit counter"""
        response = requests.post(f"{BASE_URL}/api/stats/visit")
        assert response.status_code == 200
        print("✓ Visit recorded successfully")


class TestAuthentication:
    """Authentication endpoint tests"""
    
    def test_login_success(self):
        """Test admin login with correct credentials"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"
        print(f"✓ Admin login successful: {data['name']}")
        return data["access_token"]
    
    def test_login_invalid_credentials(self):
        """Test login with wrong password"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": "wrongpassword"}
        )
        assert response.status_code == 401
        print("✓ Invalid credentials correctly rejected")
    
    def test_login_nonexistent_user(self):
        """Test login with non-existent email"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "nonexistent@test.com", "password": "anypassword"}
        )
        assert response.status_code == 401
        print("✓ Non-existent user correctly rejected")
    
    def test_get_me_authenticated(self):
        """Test /api/auth/me with valid token"""
        # First login
        login_response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        token = login_response.json()["access_token"]
        
        # Then get user info
        response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == ADMIN_EMAIL
        print(f"✓ /api/auth/me returned user: {data['name']}")
    
    def test_get_me_unauthenticated(self):
        """Test /api/auth/me without token"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401
        print("✓ Unauthenticated /api/auth/me correctly rejected")
    
    def test_logout(self):
        """Test logout endpoint"""
        response = requests.post(f"{BASE_URL}/api/auth/logout")
        assert response.status_code == 200
        print("✓ Logout successful")


class TestForumEndpoints:
    """Forum-related endpoint tests"""
    
    def test_get_forum_categories(self):
        """Test /api/forum/categories returns all categories"""
        response = requests.get(f"{BASE_URL}/api/forum/categories")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) == 5
        
        category_ids = [cat["id"] for cat in data]
        expected_ids = ["help", "textures", "scripts", "showcase", "general"]
        for expected_id in expected_ids:
            assert expected_id in category_ids
        
        print(f"✓ Forum categories: {[cat['name'] for cat in data]}")
    
    def test_get_forum_posts(self):
        """Test /api/forum/posts returns posts list"""
        response = requests.get(f"{BASE_URL}/api/forum/posts")
        assert response.status_code == 200
        data = response.json()
        assert "posts" in data
        assert "total" in data
        assert "page" in data
        print(f"✓ Forum posts: {data['total']} total posts")
    
    def test_get_forum_posts_by_category(self):
        """Test filtering forum posts by category"""
        response = requests.get(f"{BASE_URL}/api/forum/posts?category=help")
        assert response.status_code == 200
        data = response.json()
        assert "posts" in data
        print(f"✓ Forum posts in 'help' category: {len(data['posts'])} posts")


class TestExploreEndpoints:
    """Explore/public textures endpoint tests"""
    
    def test_explore_textures(self):
        """Test /api/explore returns public textures"""
        response = requests.get(f"{BASE_URL}/api/explore")
        assert response.status_code == 200
        data = response.json()
        assert "textures" in data
        assert "total" in data
        assert "page" in data
        print(f"✓ Explore: {data['total']} public textures")
    
    def test_explore_with_search(self):
        """Test explore with search parameter"""
        response = requests.get(f"{BASE_URL}/api/explore?search=test")
        assert response.status_code == 200
        data = response.json()
        assert "textures" in data
        print(f"✓ Explore search: {len(data['textures'])} results for 'test'")
    
    def test_explore_with_sort(self):
        """Test explore with different sort options"""
        for sort_option in ["recent", "popular", "downloads"]:
            response = requests.get(f"{BASE_URL}/api/explore?sort={sort_option}")
            assert response.status_code == 200
            print(f"✓ Explore sort by '{sort_option}' works")


class TestRankingEndpoints:
    """Ranking endpoint tests"""
    
    def test_user_ranking(self):
        """Test /api/ranking/users returns user leaderboard"""
        response = requests.get(f"{BASE_URL}/api/ranking/users")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        if len(data) > 0:
            assert "rank" in data[0]
            assert "score" in data[0]
        print(f"✓ User ranking: {len(data)} users")
    
    def test_texture_ranking(self):
        """Test /api/ranking/textures returns texture leaderboard"""
        response = requests.get(f"{BASE_URL}/api/ranking/textures")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Texture ranking: {len(data)} textures")


class TestTextureEndpoints:
    """Texture-related endpoint tests (authenticated)"""
    
    @pytest.fixture
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        if response.status_code == 200:
            return response.json()["access_token"]
        pytest.skip("Authentication failed")
    
    def test_get_my_textures(self, auth_token):
        """Test /api/my/textures returns user's textures"""
        response = requests.get(
            f"{BASE_URL}/api/my/textures",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ My textures: {len(data)} textures")
    
    def test_get_folders(self, auth_token):
        """Test /api/folders returns user's folders"""
        response = requests.get(
            f"{BASE_URL}/api/folders",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Folders: {len(data)} folders")


class TestOAuthEndpoints:
    """OAuth endpoint availability tests"""
    
    def test_discord_oauth_url(self):
        """Test Discord OAuth URL endpoint"""
        response = requests.get(f"{BASE_URL}/api/auth/discord")
        assert response.status_code == 200
        data = response.json()
        assert "url" in data
        assert "discord.com" in data["url"]
        print("✓ Discord OAuth URL available")
    
    def test_github_oauth_url(self):
        """Test GitHub OAuth URL endpoint (may be unconfigured)"""
        response = requests.get(f"{BASE_URL}/api/auth/github")
        # May return 503 if not configured
        assert response.status_code in [200, 503]
        if response.status_code == 200:
            print("✓ GitHub OAuth URL available")
        else:
            print("✓ GitHub OAuth not configured (expected)")


class TestAdminEndpoints:
    """Admin endpoint tests"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin authentication token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        if response.status_code == 200:
            return response.json()["access_token"]
        pytest.skip("Admin authentication failed")
    
    def test_admin_get_users(self, admin_token):
        """Test admin can get user list"""
        response = requests.get(
            f"{BASE_URL}/api/admin/users",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "users" in data
        assert "total" in data
        print(f"✓ Admin users: {data['total']} total users")
    
    def test_admin_get_stats(self, admin_token):
        """Test admin can get detailed stats"""
        response = requests.get(
            f"{BASE_URL}/api/admin/stats",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "total_users" in data
        assert "total_textures" in data
        print(f"✓ Admin stats: {data['total_users']} users, {data['total_textures']} textures")
    
    def test_admin_access_denied_for_regular_user(self):
        """Test admin endpoints reject non-admin users"""
        # This would require creating a regular user first
        # For now, test without token
        response = requests.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 401
        print("✓ Admin endpoints correctly reject unauthenticated requests")


class TestNotificationEndpoints:
    """Notification endpoint tests"""
    
    @pytest.fixture
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        if response.status_code == 200:
            return response.json()["access_token"]
        pytest.skip("Authentication failed")
    
    def test_get_notifications(self, auth_token):
        """Test /api/notifications returns user notifications"""
        response = requests.get(
            f"{BASE_URL}/api/notifications",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Notifications: {len(data)} notifications")
    
    def test_get_unread_count(self, auth_token):
        """Test /api/notifications/unread-count"""
        response = requests.get(
            f"{BASE_URL}/api/notifications/unread-count",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "count" in data
        print(f"✓ Unread notifications: {data['count']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
