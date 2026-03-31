import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewBulletinComponent } from './view-bulletin.component';

describe('ViewBulletinComponent', () => {
  let component: ViewBulletinComponent;
  let fixture: ComponentFixture<ViewBulletinComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewBulletinComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewBulletinComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
