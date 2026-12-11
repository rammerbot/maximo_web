from django.db import models
class Category(models.Model):
    name=models.CharField(max_length=120,unique=True); slug=models.SlugField(unique=True); is_active=models.BooleanField(default=True)
    def __str__(self): return self.name
class Brand(models.Model):
    name=models.CharField(max_length=120,unique=True); is_active=models.BooleanField(default=True)
    def __str__(self): return self.name
class MotorcycleBrand(models.Model):
    name=models.CharField(max_length=120,unique=True)
    def __str__(self): return self.name
class MotorcycleModel(models.Model):
    brand=models.ForeignKey(MotorcycleBrand,on_delete=models.CASCADE,related_name="models")
    name=models.CharField(max_length=120)
    years=models.CharField(max_length=80,blank=True,help_text="Ej. 2018-2024")
    class Meta: unique_together=("brand","name")
    def __str__(self): return f"{self.brand} {self.name}"
class Product(models.Model):
    sku=models.CharField(max_length=50,unique=True)
    name=models.CharField(max_length=180)
    description=models.TextField(blank=True)
    category=models.ForeignKey(Category,on_delete=models.PROTECT,related_name="products")
    brand=models.ForeignKey(Brand,null=True,blank=True,on_delete=models.SET_NULL)
    cost_usd=models.DecimalField(max_digits=14,decimal_places=2,default=0)
    price_usd=models.DecimalField(max_digits=14,decimal_places=2)
    image=models.ImageField(upload_to="products/",blank=True)
    is_active=models.BooleanField(default=True)
    created_at=models.DateTimeField(auto_now_add=True); updated_at=models.DateTimeField(auto_now=True)
    def __str__(self): return f"{self.sku} — {self.name}"
class ProductCompatibility(models.Model):
    product=models.ForeignKey(Product,on_delete=models.CASCADE,related_name="compatibilities")
    motorcycle_model=models.ForeignKey(MotorcycleModel,on_delete=models.CASCADE)
    year_from=models.PositiveSmallIntegerField(null=True,blank=True)
    year_to=models.PositiveSmallIntegerField(null=True,blank=True)
    notes=models.CharField(max_length=240,blank=True)
    class Meta: unique_together=("product","motorcycle_model","year_from","year_to")
