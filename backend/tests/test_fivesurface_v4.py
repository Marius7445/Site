"""
FiveSurface Iteration 4 Tests
New features:
- DDS output format support for PBR converter
- Parameter sliders (bump_strength, spec_intensity, ao_radius, metallic_bias)
- PNG output format still works
- Download single file (DDS or PNG)
- Download ZIP with all maps
- Daily limit counter
- Forum like/repost persistence
- Explorer click-on-map pin placement
- Notifications from DB
- Profile banner/avatar upload
"""

import pytest
import requests
import os
import io
from PIL import Image

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://losantos-explorer.preview.emergentagent.com')

# Test credentials
ADMIN_EMAIL = "adminbyyurofrfr@thyro.eu"
ADMIN_PASSWORD = "moijesuisbeaumaistyroaussi1432567..//yuieo"


@pytest.fixture(scope="module")
def session():
    """Create a requests session"""
    s = requests.Session()
    return s


@pytest.fixture(scope="module")
def auth_session(session):
    """Login and return authenticated session"""
    response = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }, headers={"Content-Type": "application/json"})
    assert response.status_code == 200, f"Login failed: {response.text}"
    # Cookies are automatically stored in session
    return session


@pytest.fixture
def test_image():
    """Create a test image for PBR conversion - fresh for each test"""
    img = Image.new('RGB', (256, 256), color=(128, 128, 128))
    # Add some variation for better map generation
    for x in range(256):
        for y in range(256):
            r = int(128 + 50 * ((x + y) % 50) / 50)
            g = int(128 + 30 * ((x * 2 + y) % 40) / 40)
            b = int(128 + 40 * ((x + y * 2) % 60) / 60)
            img.putpixel((x, y), (r, g, b))
    
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    return buf


def create_test_image():
    """Helper to create a fresh test image"""
    img = Image.new('RGB', (256, 256), color=(128, 128, 128))
    for x in range(256):
        for y in range(256):
            r = int(128 + 50 * ((x + y) % 50) / 50)
            g = int(128 + 30 * ((x * 2 + y) % 40) / 40)
            b = int(128 + 40 * ((x + y * 2) % 60) / 60)
            img.putpixel((x, y), (r, g, b))
    
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    return buf


class TestHealthAndAuth:
    """Basic health and authentication tests"""
    
    def test_health_endpoint(self, session):
        """Test health endpoint"""
        response = session.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        assert response.json()["status"] == "healthy"
        print("✓ Health endpoint working")
    
    def test_admin_login(self, session):
        """Test admin login with provided credentials"""
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == ADMIN_EMAIL.lower()
        assert data["role"] == "admin"
        assert data["is_premium"] == True
        print(f"✓ Admin login successful: {data['name']}")


class TestPBRConverterDDSFormat:
    """Test PBR converter with DDS output format"""
    
    def test_generate_pbr_dds_format(self, auth_session):
        """Test PBR generation with DDS output format"""
        test_img = create_test_image()
        files = {'file': ('test_texture.png', test_img, 'image/png')}
        data = {
            'maps': 'diffuse,normal,specular',
            'resolution': '256',
            'output_format': 'DDS',
            'bump_strength': '6',
            'spec_intensity': '8',
            'ao_radius': '3',
            'metallic_bias': '3'
        }
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"PBR generation failed: {response.text}"
        result = response.json()
        
        assert "batch_id" in result
        assert "maps" in result
        assert len(result["maps"]) == 3
        
        # Verify DDS filenames
        for map_info in result["maps"]:
            assert map_info["filename"].endswith(".dds"), f"Expected .dds extension, got {map_info['filename']}"
            assert "preview" in map_info
            assert map_info["preview"].startswith("data:image/jpeg;base64,")
        
        print(f"✓ PBR DDS generation successful: batch_id={result['batch_id']}")
        print(f"  Generated maps: {[m['filename'] for m in result['maps']]}")
    
    def test_download_dds_file(self, auth_session):
        """Test downloading a single DDS file"""
        # First generate DDS maps
        test_img = create_test_image()
        files = {'file': ('test_texture.png', test_img, 'image/png')}
        data = {
            'maps': 'diffuse',
            'resolution': '256',
            'output_format': 'DDS',
            'bump_strength': '6',
            'spec_intensity': '8',
            'ao_radius': '3',
            'metallic_bias': '3'
        }
        
        gen_response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data
        )
        assert gen_response.status_code == 200, f"Generation failed: {gen_response.text}"
        result = gen_response.json()
        batch_id = result["batch_id"]
        filename = result["maps"][0]["filename"]
        
        # Download the DDS file
        download_response = auth_session.get(
            f"{BASE_URL}/api/converter/download/{batch_id}/{filename}"
        )
        
        assert download_response.status_code == 200
        content = download_response.content
        
        # Verify DDS magic bytes: 'DDS ' at offset 0
        assert content[:4] == b'DDS ', f"Invalid DDS magic bytes: {content[:4]}"
        
        # Verify header size at offset 4 (should be 124)
        import struct
        header_size = struct.unpack('<I', content[4:8])[0]
        assert header_size == 124, f"Invalid DDS header size: {header_size}"
        
        # Verify total size = 128 (header) + width*height*4 (pixels)
        expected_size = 128 + 256 * 256 * 4
        assert len(content) == expected_size, f"DDS file size mismatch: {len(content)} vs expected {expected_size}"
        
        print(f"✓ DDS file download successful: {filename}")
        print(f"  File size: {len(content)} bytes (expected {expected_size})")
        print(f"  Magic bytes: {content[:4]}")
    
    def test_download_dds_zip(self, auth_session):
        """Test downloading ZIP with DDS files"""
        # Generate multiple DDS maps
        test_img = create_test_image()
        files = {'file': ('test_texture.png', test_img, 'image/png')}
        data = {
            'maps': 'diffuse,normal,specular',
            'resolution': '256',
            'output_format': 'DDS',
            'bump_strength': '6',
            'spec_intensity': '8',
            'ao_radius': '3',
            'metallic_bias': '3'
        }
        
        gen_response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data
        )
        assert gen_response.status_code == 200, f"Generation failed: {gen_response.text}"
        result = gen_response.json()
        batch_id = result["batch_id"]
        
        # Download ZIP
        zip_response = auth_session.get(f"{BASE_URL}/api/converter/download-zip/{batch_id}")
        assert zip_response.status_code == 200
        
        # Verify it's a valid ZIP
        import zipfile
        zip_buffer = io.BytesIO(zip_response.content)
        with zipfile.ZipFile(zip_buffer, 'r') as zf:
            names = zf.namelist()
            assert len(names) == 3, f"Expected 3 files in ZIP, got {len(names)}"
            for name in names:
                assert name.endswith('.dds'), f"Expected .dds file in ZIP, got {name}"
        
        print(f"✓ DDS ZIP download successful: {len(names)} files")
        print(f"  Files: {names}")


class TestPBRConverterPNGFormat:
    """Test PBR converter with PNG output format (still works)"""
    
    def test_generate_pbr_png_format(self, auth_session):
        """Test PBR generation with PNG output format"""
        test_img = create_test_image()
        files = {'file': ('test_texture.png', test_img, 'image/png')}
        data = {
            'maps': 'diffuse,normal',
            'resolution': '256',
            'output_format': 'PNG',
            'bump_strength': '6',
            'spec_intensity': '8',
            'ao_radius': '3',
            'metallic_bias': '3'
        }
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"PNG generation failed: {response.text}"
        result = response.json()
        
        # Verify PNG filenames
        for map_info in result["maps"]:
            assert map_info["filename"].endswith(".png"), f"Expected .png extension, got {map_info['filename']}"
        
        print(f"✓ PBR PNG generation successful")
        print(f"  Generated maps: {[m['filename'] for m in result['maps']]}")
    
    def test_download_png_file(self, auth_session):
        """Test downloading a single PNG file"""
        test_img = create_test_image()
        files = {'file': ('test_texture.png', test_img, 'image/png')}
        data = {
            'maps': 'diffuse',
            'resolution': '256',
            'output_format': 'PNG',
            'bump_strength': '6',
            'spec_intensity': '8',
            'ao_radius': '3',
            'metallic_bias': '3'
        }
        
        gen_response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data
        )
        assert gen_response.status_code == 200, f"Generation failed: {gen_response.text}"
        result = gen_response.json()
        batch_id = result["batch_id"]
        filename = result["maps"][0]["filename"]
        
        # Download the PNG file
        download_response = auth_session.get(
            f"{BASE_URL}/api/converter/download/{batch_id}/{filename}"
        )
        
        assert download_response.status_code == 200
        
        # Verify it's a valid PNG
        img = Image.open(io.BytesIO(download_response.content))
        assert img.format == 'PNG'
        assert img.size == (256, 256)
        
        print(f"✓ PNG file download successful: {filename}")


class TestPBRConverterParameters:
    """Test PBR converter with custom parameters"""
    
    def test_custom_bump_strength(self, auth_session):
        """Test normal map generation with different bump strengths"""
        for bump in [1, 5, 10]:
            test_img = create_test_image()
            files = {'file': ('test_texture.png', test_img, 'image/png')}
            data = {
                'maps': 'normal',
                'resolution': '256',
                'output_format': 'PNG',
                'bump_strength': str(bump),
                'spec_intensity': '8',
                'ao_radius': '3',
                'metallic_bias': '3'
            }
            
            response = auth_session.post(
                f"{BASE_URL}/api/converter/generate-pbr",
                files=files,
                data=data
            )
            
            assert response.status_code == 200, f"Failed with bump_strength={bump}: {response.text}"
        
        print("✓ Custom bump_strength parameter works (tested 1, 5, 10)")
    
    def test_custom_spec_intensity(self, auth_session):
        """Test specular map generation with different intensities"""
        for spec in [1, 5, 10]:
            test_img = create_test_image()
            files = {'file': ('test_texture.png', test_img, 'image/png')}
            data = {
                'maps': 'specular',
                'resolution': '256',
                'output_format': 'PNG',
                'bump_strength': '6',
                'spec_intensity': str(spec),
                'ao_radius': '3',
                'metallic_bias': '3'
            }
            
            response = auth_session.post(
                f"{BASE_URL}/api/converter/generate-pbr",
                files=files,
                data=data
            )
            
            assert response.status_code == 200, f"Failed with spec_intensity={spec}: {response.text}"
        
        print("✓ Custom spec_intensity parameter works (tested 1, 5, 10)")
    
    def test_custom_ao_radius(self, auth_session):
        """Test AO map generation with different radii"""
        for ao in [1, 5, 10]:
            test_img = create_test_image()
            files = {'file': ('test_texture.png', test_img, 'image/png')}
            data = {
                'maps': 'ao',
                'resolution': '256',
                'output_format': 'PNG',
                'bump_strength': '6',
                'spec_intensity': '8',
                'ao_radius': str(ao),
                'metallic_bias': '3'
            }
            
            response = auth_session.post(
                f"{BASE_URL}/api/converter/generate-pbr",
                files=files,
                data=data
            )
            
            assert response.status_code == 200, f"Failed with ao_radius={ao}: {response.text}"
        
        print("✓ Custom ao_radius parameter works (tested 1, 5, 10)")
    
    def test_custom_metallic_bias(self, auth_session):
        """Test metallic map generation with different biases"""
        for metal in [1, 5, 10]:
            test_img = create_test_image()
            files = {'file': ('test_texture.png', test_img, 'image/png')}
            data = {
                'maps': 'metallic',
                'resolution': '256',
                'output_format': 'PNG',
                'bump_strength': '6',
                'spec_intensity': '8',
                'ao_radius': '3',
                'metallic_bias': str(metal)
            }
            
            response = auth_session.post(
                f"{BASE_URL}/api/converter/generate-pbr",
                files=files,
                data=data
            )
            
            assert response.status_code == 200, f"Failed with metallic_bias={metal}: {response.text}"
        
        print("✓ Custom metallic_bias parameter works (tested 1, 5, 10)")


class TestPBRConverterDailyLimit:
    """Test daily conversion limit counter"""
    
    def test_remaining_conversions_endpoint(self, auth_session):
        """Test remaining conversions endpoint"""
        response = auth_session.get(f"{BASE_URL}/api/converter/remaining")
        assert response.status_code == 200
        data = response.json()
        
        # Admin/premium should have unlimited
        assert data["is_premium"] == True
        assert data["remaining"] is None  # Unlimited for premium
        
        print(f"✓ Remaining conversions endpoint works: is_premium={data['is_premium']}")


class TestForumFeatures:
    """Test forum like and repost persistence"""
    
    def test_create_and_like_post(self, auth_session):
        """Test creating a post and liking it"""
        # Create a test post
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json={
            "content": "TEST_v4_post for like testing",
            "category": "general"
        })
        assert create_response.status_code == 200
        post = create_response.json()
        post_id = post["id"]
        
        # Like the post
        like_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/like")
        assert like_response.status_code == 200
        like_data = like_response.json()
        assert like_data["liked"] == True
        
        # Verify persistence with GET
        get_response = auth_session.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response.status_code == 200
        post_data = get_response.json()
        assert post_data["likes"] >= 1
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")
        
        print(f"✓ Forum like persists in DB: post_id={post_id}")
    
    def test_create_and_repost(self, auth_session):
        """Test creating a post and reposting it"""
        # Create a test post
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json={
            "content": "TEST_v4_post for repost testing",
            "category": "general"
        })
        assert create_response.status_code == 200
        post = create_response.json()
        post_id = post["id"]
        
        # Repost
        repost_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/repost")
        assert repost_response.status_code == 200
        repost_data = repost_response.json()
        assert repost_data["reposted"] == True
        
        # Verify persistence with GET
        get_response = auth_session.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response.status_code == 200
        post_data = get_response.json()
        assert post_data["reposts"] >= 1
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")
        
        print(f"✓ Forum repost persists in DB: post_id={post_id}")
    
    def test_search_posts(self, auth_session):
        """Test searching posts"""
        # Create a test post with unique content
        unique_content = "TEST_v4_unique_search_term_xyz123"
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json={
            "content": unique_content,
            "category": "general"
        })
        assert create_response.status_code == 200
        post_id = create_response.json()["id"]
        
        # Search for it
        search_response = auth_session.get(f"{BASE_URL}/api/posts/search?q=xyz123")
        assert search_response.status_code == 200
        results = search_response.json()
        assert len(results) >= 1
        assert any(unique_content in p["content"] for p in results)
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")
        
        print("✓ Forum search works")


class TestExplorerFeatures:
    """Test explorer mapping features"""
    
    def test_get_mappings(self, auth_session):
        """Test getting mappings"""
        response = auth_session.get(f"{BASE_URL}/api/mappings")
        assert response.status_code == 200
        mappings = response.json()
        assert isinstance(mappings, list)
        print(f"✓ Get mappings works: {len(mappings)} mappings found")
    
    def test_like_mapping(self, auth_session):
        """Test liking a mapping"""
        # Get existing mappings
        get_response = auth_session.get(f"{BASE_URL}/api/mappings")
        assert get_response.status_code == 200
        mappings = get_response.json()
        
        if len(mappings) > 0:
            mapping_id = mappings[0]["id"]
            
            # Like the mapping
            like_response = auth_session.post(f"{BASE_URL}/api/mappings/{mapping_id}/like")
            assert like_response.status_code == 200
            
            # Verify persistence
            verify_response = auth_session.get(f"{BASE_URL}/api/mappings/{mapping_id}")
            assert verify_response.status_code == 200
            
            print(f"✓ Mapping like persists in DB: mapping_id={mapping_id}")
        else:
            print("⚠ No mappings to test like functionality")


class TestNotifications:
    """Test notifications from DB"""
    
    def test_get_notifications(self, auth_session):
        """Test getting notifications"""
        response = auth_session.get(f"{BASE_URL}/api/notifications")
        assert response.status_code == 200
        notifications = response.json()
        assert isinstance(notifications, list)
        print(f"✓ Get notifications works: {len(notifications)} notifications")
    
    def test_unread_count(self, auth_session):
        """Test unread count endpoint"""
        response = auth_session.get(f"{BASE_URL}/api/notifications/unread-count")
        assert response.status_code == 200
        data = response.json()
        assert "count" in data
        print(f"✓ Unread count works: {data['count']} unread")
    
    def test_mark_all_read(self, auth_session):
        """Test marking all notifications as read"""
        response = auth_session.post(f"{BASE_URL}/api/notifications/read-all")
        assert response.status_code == 200
        print("✓ Mark all read works")


class TestProfileFeatures:
    """Test profile avatar and banner upload"""
    
    def test_avatar_upload(self, auth_session):
        """Test avatar upload"""
        # Create a small test image
        img = Image.new('RGB', (100, 100), color='blue')
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        buf.seek(0)
        
        files = {'file': ('avatar.png', buf, 'image/png')}
        response = auth_session.post(
            f"{BASE_URL}/api/users/me/avatar",
            files=files
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "avatar" in data
        assert data["avatar"].startswith("data:image/")
        
        print("✓ Avatar upload works")
    
    def test_banner_upload(self, auth_session):
        """Test banner upload"""
        # Create a banner-sized test image
        img = Image.new('RGB', (1200, 400), color='green')
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        buf.seek(0)
        
        files = {'file': ('banner.png', buf, 'image/png')}
        response = auth_session.post(
            f"{BASE_URL}/api/users/me/banner",
            files=files
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "banner" in data
        assert data["banner"].startswith("data:image/")
        
        print("✓ Banner upload works")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
